import { prisma } from '@/lib/db';
import { ApiError, errorResponse, getIp, ok, parseBody } from '@/lib/api';
import { loginSchema } from '@/lib/validation';
import { createSession, verifyPassword, type Role } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const ip = getIp(req);
    enforceRateLimit(`login:${ip}`, 10, 10 * 60_000);

    const { email, password } = await parseBody(req, loginSchema);

    const user = await prisma.user.findUnique({ where: { email }, include: { wallet: true } });
    // Same message for unknown email and wrong password: no account enumeration.
    if (!user) throw new ApiError(401, 'Email or password is incorrect.');
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) throw new ApiError(401, 'Email or password is incorrect.');

    await createSession(user.id, (user.role as Role) ?? 'USER', {
      ip,
      userAgent: req.headers.get('user-agent') ?? undefined,
    });

    return ok({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        credits: user.wallet?.balanceCredits ?? 0,
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
