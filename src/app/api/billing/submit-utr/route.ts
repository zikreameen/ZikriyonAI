import { prisma } from '@/lib/db';
import { ApiError, errorResponse, ok, parseBody } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { utrSchema } from '@/lib/validation';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    enforceRateLimit(`utr:${user.id}`, 10, 10 * 60_000);

    const { orderId, utr } = await parseBody(req, utrSchema);

    const order = await prisma.order.findFirst({ where: { orderId, userId: user.id } });
    if (!order) throw new ApiError(404, 'Order not found for your account.');
    if (order.status === 'paid') throw new ApiError(409, 'This order is already approved and credited.');
    if (order.status === 'rejected') throw new ApiError(409, 'This order was rejected. Please place a new order.');
    if (order.status === 'submitted') {
      throw new ApiError(409, 'You already submitted a UTR for this order. Our team is reviewing it.');
    }

    const reused = await prisma.order.findFirst({ where: { utr, NOT: { id: order.id } } });
    if (reused) throw new ApiError(409, 'This UTR is already attached to another order. Check your UPI app for the right reference.');

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { utr, status: 'submitted', submittedAt: new Date() },
    });

    return ok({
      order: {
        id: updated.id,
        orderId: updated.orderId,
        status: updated.status,
        utr: updated.utr,
        submittedAt: updated.submittedAt?.toISOString() ?? null,
      },
      message: 'UTR received. Our team verifies UPI payments by hand — usually within a few hours.',
    });
  } catch (e) {
    return errorResponse(e);
  }
}
