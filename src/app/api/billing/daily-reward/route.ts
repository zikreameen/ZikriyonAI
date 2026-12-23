import { prisma } from '@/lib/db';
import { errorResponse, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { creditWallet } from '@/lib/credits';
import { serverEnv } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const user = await requireUser();
    const day = new Date().toISOString().slice(0, 10);
    const credits = serverEnv.dailyReward;

    const existing = await prisma.dailyReward.findUnique({ where: { userId_day: { userId: user.id, day } } });
    if (existing) return ok({ claimed: false, credits: 0, message: 'Daily reward already claimed today. Come back tomorrow.' });

    try {
      await prisma.dailyReward.create({ data: { userId: user.id, day, credits } });
    } catch {
      return ok({ claimed: false, credits: 0, message: 'Daily reward already claimed today.' });
    }

    const balance = await creditWallet(user.id, credits, 'daily_reward', { note: `Daily login reward ${day}` });
    return ok({ claimed: true, credits, balance, message: `+${credits} ZIK Credits added to your wallet.` });
  } catch (e) {
    return errorResponse(e);
  }
}
