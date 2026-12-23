import { prisma } from '@/lib/db';
import { ApiError, errorResponse, ok, parseBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { adminOrderActionSchema } from '@/lib/validation';
import { approveOrder } from '@/lib/credits';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await parseBody(req, adminOrderActionSchema);

    if (body.action === 'approve') {
      const result = await approveOrder(body.orderId, admin.id);
      return ok({
        ok: true,
        alreadyPaid: result.alreadyPaid,
        balanceAfter: 'balanceAfter' in result ? result.balanceAfter : undefined,
      });
    }

    const order = await prisma.order.findUnique({ where: { id: body.orderId } });
    if (!order) throw new ApiError(404, 'Order not found.');
    if (order.status === 'paid') throw new ApiError(409, 'This order is already paid — it cannot be rejected.');

    await prisma.order.update({
      where: { id: order.id },
      data: { status: 'rejected', note: body.reason?.slice(0, 300) ?? 'Rejected by admin', approvedById: admin.id },
    });
    return ok({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
