import { prisma } from '@/lib/db';
import { errorResponse, noStore, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATUSES = ['pending', 'submitted', 'paid', 'rejected', 'all'] as const;

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const raw = new URL(req.url).searchParams.get('status') || 'submitted';
    const status = (STATUSES as readonly string[]).includes(raw) ? raw : 'submitted';

    const orders = await prisma.order.findMany({
      where: status === 'all' ? {} : { status },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: { select: { email: true, name: true } }, approvedBy: { select: { email: true } } },
    });

    return ok(
      {
        status,
        orders: orders.map((o) => ({
          id: o.id,
          orderId: o.orderId,
          buyer: o.user.email,
          buyerName: o.user.name,
          name: o.name,
          sku: o.sku,
          amountInr: o.amountInr,
          credits: o.credits,
          status: o.status,
          utr: o.utr,
          note: o.note,
          createdAt: o.createdAt.toISOString(),
          submittedAt: o.submittedAt?.toISOString() ?? null,
          approvedAt: o.approvedAt?.toISOString() ?? null,
          approvedBy: o.approvedBy?.email ?? null,
        })),
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
