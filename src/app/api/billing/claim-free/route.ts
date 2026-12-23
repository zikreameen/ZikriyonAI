import { randomBytes } from 'crypto';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, errorResponse, ok, parseBody } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { planById, planCredits } from '@/lib/catalog';
import { creditWallet } from '@/lib/credits';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ planId: z.string().trim().min(1).max(60) });

/** Free plans (price 0) ko bina payment ke activate karta hai — ek baar per plan per user. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    enforceRateLimit(`claim:${user.id}`, 10, 60_000);

    const { planId } = await parseBody(req, schema);
    const plan = planById(planId);
    if (!plan) throw new ApiError(404, 'Plan nahi mila.');
    if (typeof plan.price !== 'number' || plan.price !== 0) {
      throw new ApiError(400, 'Ye plan free nahi hai — UPI se kharidna padega.');
    }
    const credits = planCredits(plan);
    if (credits <= 0) throw new ApiError(400, 'Is plan me koi credits nahi milte.');

    const already = await prisma.order.findFirst({
      where: { userId: user.id, sku: plan.sku, status: 'paid' },
    });
    if (already) throw new ApiError(409, 'Ye free plan aap pehle le chuke ho.');

    const order = await prisma.order.create({
      data: {
        orderId: `ZEA-${randomBytes(4).toString('hex').toUpperCase()}`,
        userId: user.id,
        sku: plan.sku,
        name: plan.name,
        kind: 'free',
        amountInr: 0,
        credits,
        status: 'paid',
        approvedAt: new Date(),
        note: 'Free activation',
      },
    });

    const balance = await creditWallet(user.id, credits, 'topup', {
      refId: order.orderId,
      note: `${plan.name} (free activation)`,
    });

    return ok({ order: { orderId: order.orderId, credits }, balance });
  } catch (e) {
    return errorResponse(e);
  }
}
