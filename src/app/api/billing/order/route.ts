import { randomBytes } from 'crypto';
import QRCode from 'qrcode';
import { prisma } from '@/lib/db';
import { ApiError, errorResponse, ok, parseBody } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { orderSchema } from '@/lib/validation';
import { planById, planCredits } from '@/lib/catalog';
import { serverEnv } from '@/lib/env';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    enforceRateLimit(`order:${user.id}`, 10, 60_000);

    const { planId } = await parseBody(req, orderSchema);
    const plan = planById(planId);
    if (!plan) throw new ApiError(404, 'That plan no longer exists. Reload the catalog.');

    const price = typeof plan.price === 'number' ? plan.price : null;
    if (price === null || price <= 0) {
      throw new ApiError(400, `${plan.name} is sold through support, not UPI checkout. Use Contact sales.`);
    }
    const credits = planCredits(plan);
    if (credits <= 0) {
      throw new ApiError(400, `${plan.name} does not grant ZIK Credits — request it through support.`);
    }

    const orderId = `ZEA-${randomBytes(4).toString('hex').toUpperCase()}`;
    const order = await prisma.order.create({
      data: {
        orderId,
        userId: user.id,
        sku: plan.sku,
        name: plan.name,
        kind: plan.kind === 'sub' ? 'plan' : plan.group === 'pack' ? 'pack' : plan.group === 'pass' ? 'pass' : 'recharge',
        amountInr: price,
        credits,
      },
    });

    const note = `${orderId} ZikriyonAI`;
    const upiLink =
      `upi://pay?pa=${encodeURIComponent(serverEnv.upiId)}` +
      `&pn=${encodeURIComponent(serverEnv.upiName)}` +
      `&am=${price.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;

    const qr = await QRCode.toDataURL(upiLink, {
      margin: 1,
      width: 320,
      color: { dark: '#0f172a', light: '#ffffff' },
    });

    return ok({
      order: {
        id: order.id,
        orderId: order.orderId,
        name: order.name,
        amountInr: order.amountInr,
        credits: order.credits,
        status: order.status,
        createdAt: order.createdAt.toISOString(),
      },
      payment: { upiId: serverEnv.upiId, upiName: serverEnv.upiName, note, upiLink, qr },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
