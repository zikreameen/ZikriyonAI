import { z } from 'zod';
import { decodeProtectedHeader, importX509, jwtVerify } from 'jose';

type VerifyKey = Awaited<ReturnType<typeof importX509>>;
import { prisma } from '@/lib/db';
import { ApiError, errorResponse, getIp, ok, parseBody } from '@/lib/api';
import { createSession } from '@/lib/auth';
import { creditWallet } from '@/lib/credits';
import { serverEnv } from '@/lib/env';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ idToken: z.string().min(20) });

/**
 * Firebase ID tokens are RS256 JWTs signed by Google. We verify them against Google's
 * published certificates — no service-account file or Admin SDK secret needed.
 *
 * NOTE: that endpoint returns `{ "<kid>": "-----BEGIN CERTIFICATE-----..." }`, i.e. an
 * x509 *map*, not a JWKS. So we resolve the key by the token's `kid` and import the PEM
 * ourselves (createRemoteJWKSet would reject the payload as a malformed JWK Set).
 */
const GOOGLE_CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

type CertCache = { certs: Record<string, string>; expiresAt: number; keys: Map<string, VerifyKey> };
let certCache: CertCache | null = null;

async function googleCerts(): Promise<CertCache> {
  if (certCache && certCache.expiresAt > Date.now()) return certCache;

  let res: Response;
  try {
    res = await fetch(GOOGLE_CERTS_URL, { cache: 'no-store' });
  } catch (e) {
    throw new ApiError(
      502,
      `Could not reach Google's certificate endpoint to verify the Google token (${e instanceof Error ? e.message : 'network error'}).`,
    );
  }
  if (!res.ok) {
    throw new ApiError(502, `Google's certificate endpoint replied ${res.status} ${res.statusText}.`);
  }

  const certs = (await res.json()) as Record<string, string>;
  if (!certs || typeof certs !== 'object' || Object.keys(certs).length === 0) {
    throw new ApiError(502, "Google's certificate endpoint returned an unexpected payload.");
  }

  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1] ?? 3600);
  certCache = { certs, expiresAt: Date.now() + Math.min(maxAge, 3600) * 1000, keys: new Map() };
  return certCache;
}

async function keyForToken(idToken: string): Promise<VerifyKey> {
  const cache = await googleCerts();
  let kid: string | undefined;
  try {
    kid = decodeProtectedHeader(idToken).kid;
  } catch {
    throw new ApiError(401, 'The Google token is not a valid JWT.');
  }
  if (!kid) throw new ApiError(401, 'The Google token has no key id (kid).');

  const cached = cache.keys.get(kid);
  if (cached) return cached;

  const pem = cache.certs[kid];
  if (!pem) {
    // certificates rotate: drop the cache so the next attempt re-fetches
    certCache = null;
    throw new ApiError(401, `Unknown Google signing key (kid ${kid}). Try signing in again.`);
  }
  const key = await importX509(pem, 'RS256');
  cache.keys.set(kid, key);
  return key;
}

type Claims = { sub?: string; email?: string; name?: string; picture?: string; user_id?: string; email_verified?: boolean };

export async function POST(req: Request) {
  try {
    const ip = getIp(req);
    enforceRateLimit(`fb:${ip}`, 20, 10 * 60_000);

    const { idToken } = await parseBody(req, schema);
    const projectId = serverEnv.firebaseProjectId;

    let claims: Claims;
    try {
      const key = await keyForToken(idToken);
      const { payload } = await jwtVerify(idToken, key, {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
        algorithms: ['RS256'],
      });
      claims = payload as Claims;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError(
        401,
        `Firebase token could not be verified (${e instanceof Error ? e.message : 'invalid token'}). ` +
          `Check that FIREBASE_PROJECT_ID matches the project the client uses.`,
      );
    }

    const uid = claims.user_id || claims.sub;
    const email = claims.email?.toLowerCase();
    if (!uid || !email) throw new ApiError(400, 'The Firebase token has no email/uid — enable the Email scope in Google sign-in.');

    const existing = await prisma.user.findFirst({ where: { OR: [{ firebaseUid: uid }, { email }] } });

    let userId: string;
    if (existing) {
      // link the Firebase identity to the existing account (same email) and refresh the profile
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          firebaseUid: uid,
          provider: existing.provider === 'password' ? 'password+google' : 'google',
          name: existing.name ?? claims.name ?? null,
          photoUrl: claims.picture ?? existing.photoUrl ?? null,
        },
      });
      userId = existing.id;
    } else {
      let referralCode = 'ZEA' + Math.random().toString(16).slice(2, 8).toUpperCase();
      for (let i = 0; i < 5; i++) {
        if (!(await prisma.user.findUnique({ where: { referralCode } }))) break;
        referralCode = 'ZEA' + Math.random().toString(16).slice(2, 8).toUpperCase();
      }
      const created = await prisma.user.create({
        data: {
          email,
          name: claims.name ?? null,
          passwordHash: '', // Google accounts sign in with Firebase only
          provider: 'google',
          firebaseUid: uid,
          photoUrl: claims.picture ?? null,
          referralCode,
          wallet: { create: { balanceCredits: 0 } },
        },
      });
      userId = created.id;
      const bonus = serverEnv.signupBonus;
      if (bonus > 0) await creditWallet(userId, bonus, 'signup_bonus', { note: 'Welcome credits (Google sign-in)' });
    }

    const fresh = await prisma.user.findUnique({ where: { id: userId }, include: { wallet: true } });
    await createSession(userId, (fresh?.role as 'USER' | 'ADMIN') ?? 'USER', {
      ip,
      userAgent: req.headers.get('user-agent') ?? undefined,
    });

    return ok({
      user: {
        id: userId,
        email: fresh?.email,
        name: fresh?.name,
        role: fresh?.role,
        credits: fresh?.wallet?.balanceCredits ?? 0,
        photoUrl: fresh?.photoUrl ?? null,
        provider: fresh?.provider,
      },
      linked: Boolean(existing),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
