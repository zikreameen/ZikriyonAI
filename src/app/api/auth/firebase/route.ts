import { z } from 'zod';
import { createRemoteJWKSet, jwtVerify } from 'jose';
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
 */
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
function googleKeys() {
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'));
  }
  return jwks;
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
      const { payload } = await jwtVerify(idToken, googleKeys(), {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
        algorithms: ['RS256'],
      });
      claims = payload as Claims;
    } catch (e) {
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
