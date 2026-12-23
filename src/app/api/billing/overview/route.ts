import { prisma } from '@/lib/db';
import { errorResponse, noStore, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { getBalance } from '@/lib/credits';
import { serverEnv } from '@/lib/env';
import { REWARDS } from '@/lib/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const day = new Date().toISOString().slice(0, 10);

    const [balance, txns, orders, reward, referred, student] = await Promise.all([
      getBalance(user.id),
      prisma.creditTransaction.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 25 }),
      prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 25 }),
      prisma.dailyReward.findUnique({ where: { userId_day: { userId: user.id, day } } }),
      prisma.user.count({ where: { referredBy: user.id } }),
      prisma.studentVerification.findFirst({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
    ]);

    return ok(
      {
        balance,
        dailyRewardCredits: serverEnv.dailyReward,
        dailyRewardAvailable: !reward,
        referral: {
          code: user.referralCode,
          invited: referred,
          inviterReward: REWARDS.referral.inviter,
          inviteeReward: REWARDS.referral.invitee,
        },
        transactions: txns.map((t) => ({
          id: t.id,
          delta: t.delta,
          balanceAfter: t.balanceAfter,
          kind: t.kind,
          note: t.note,
          createdAt: t.createdAt.toISOString(),
        })),
        orders: orders.map((o) => ({
          id: o.id,
          orderId: o.orderId,
          name: o.name,
          amountInr: o.amountInr,
          credits: o.credits,
          status: o.status,
          utr: o.utr,
          createdAt: o.createdAt.toISOString(),
          submittedAt: o.submittedAt?.toISOString() ?? null,
          approvedAt: o.approvedAt?.toISOString() ?? null,
        })),
        student: student
          ? {
              id: student.id,
              status: student.status,
              college: student.college,
              createdAt: student.createdAt.toISOString(),
              note: student.note,
            }
          : null,
        upiId: serverEnv.upiId,
        upiName: serverEnv.upiName,
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
