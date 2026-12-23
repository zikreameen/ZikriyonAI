import { prisma } from '@/lib/db';
import { errorResponse, getIp, ok, parseBody, ApiError } from '@/lib/api';
import { signupSchema } from '@/lib/validation';
import { createSession, hashPassword, makeReferralCode } from '@/lib/auth';
import { creditWallet } from '@/lib/credits';
import { serverEnv } from '@/lib/env';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const ip = getIp(req);
    enforceRateLimit(`signup:${ip}`, 5, 15 * 60_000);

    const { name, email, password, referral } = await parseBody(req, signupSchema);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new ApiError(409, 'An account with this email already exists. Try signing in.');

    const inviter = referral
      ? await prisma.user.findUnique({ where: { referralCode: referral.toUpperCase() } })
      : null;

    const passwordHash = await hashPassword(password);
    let referralCode = makeReferralCode();
    for (let i = 0; i < 5; i++) {
      const clash = await prisma.user.findUnique({ where: { referralCode } });
      if (!clash) break;
      referralCode = makeReferralCode();
    }

    const user = await prisma.user.create({
      data: {
        email,
        name: name ?? null,
        passwordHash,
        referralCode,
        referredBy: inviter?.id ?? null,
        referredByAt: inviter ? new Date() : null,
        wallet: { create: { balanceCredits: 0 } },
      },
    });

    const bonus = serverEnv.signupBonus;
    if (bonus > 0) await creditWallet(user.id, bonus, 'signup_bonus', { note: 'Welcome credits' });

    if (inviter) {
      // referrer ko zyada, naye user ko kam
      const inviterReward = serverEnv.referralInviter;
      const inviteeReward = serverEnv.referralInvitee;
      await creditWallet(inviter.id, inviterReward, 'referral', {
        refId: user.id,
        note: `Referral: ${email} joined`,
      });
      if (inviteeReward > 0) {
        await creditWallet(user.id, inviteeReward, 'referral', {
          refId: inviter.id,
          note: `Referral bonus from ${inviter.referralCode}`,
        });
      }
    }

    await createSession(user.id, 'USER', { ip, userAgent: req.headers.get('user-agent') ?? undefined });

    return ok({ user: { id: user.id, email: user.email, name: user.name, referralCode: user.referralCode } });
  } catch (e) {
    return errorResponse(e);
  }
}
