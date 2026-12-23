import { prisma } from '@/lib/db';
import { errorResponse, noStore, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const orders = await prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 50 });
    return ok(
      {
        orders: orders.map((o) => ({
          id: o.id,
          orderId: o.orderId,
          name: o.name,
          amountInr: o.amountInr,
          credits: o.credits,
          status: o.status,
          utr: o.utr,
          note: o.note,
          createdAt: o.createdAt.toISOString(),
          submittedAt: o.submittedAt?.toISOString() ?? null,
          approvedAt: o.approvedAt?.toISOString() ?? null,
        })),
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
