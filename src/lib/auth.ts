import { cookies, headers } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'crypto';
import { prisma } from './db';
import { serverEnv } from './env';
import { ApiError } from './api';

export const SESSION_COOKIE = 'zik_session';
const SESSION_DAYS = 30;

export type Role = 'USER' | 'ADMIN';

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  credits: number;
  referralCode: string;
  createdAt: string;
  customInstructions?: string | null;
};

function secretKey() {
  return new TextEncoder().encode(serverEnv.sessionSecret);
}

function isHttps(): boolean {
  const h = headers();
  const proto = h.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  if ((h.get('x-forwarded-ssl') || '') === 'on') return true;
  // No proxy header (plain `next start`): trust the host. localhost stays insecure so
  // http://localhost logins work; any real host falls back to the public app URL scheme.
  const host = (h.get('host') || '').toLowerCase();
  if (host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('[::1]') || host.startsWith('0.0.0.0')) {
    return false;
  }
  return (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https://');
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 11);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function makeReferralCode(): string {
  return 'ZEA' + randomBytes(3).toString('hex').toUpperCase();
}

export async function createSession(userId: string, role: Role, meta: { ip?: string; userAgent?: string }) {
  const jti = randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await prisma.session.create({
    data: { id: jti, userId, expiresAt, ip: meta.ip ?? null, userAgent: meta.userAgent?.slice(0, 255) ?? null },
  });
  const token = await new SignJWT({ role })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(secretKey());

  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps(),
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });
  await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  return jti;
}

export async function destroySession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, secretKey());
      if (payload.jti) await prisma.session.deleteMany({ where: { id: payload.jti } });
    } catch {
      /* expired or tampered token: nothing to revoke */
    }
  }
  cookies().set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0, sameSite: 'lax', secure: isHttps() });
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const sub = payload.sub;
    const jti = payload.jti;
    if (!sub || !jti) return null;
    const session = await prisma.session.findUnique({
      where: { id: jti },
      include: { user: { include: { wallet: true } } },
    });
    if (!session || session.userId !== sub) return null;
    if (session.expiresAt.getTime() < Date.now()) {
      await prisma.session.deleteMany({ where: { id: jti } });
      return null;
    }
    const u = session.user;
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      role: (u.role as Role) ?? 'USER',
      credits: u.wallet?.balanceCredits ?? 0,
      referralCode: u.referralCode,
      createdAt: u.createdAt.toISOString(),
      customInstructions: u.customInstructions ?? null,
    };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) throw new ApiError(401, 'Please sign in to continue.');
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser();
  if (u.role !== 'ADMIN') throw new ApiError(403, 'Admin access only.');
  return u;
}
