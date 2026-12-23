import { prisma } from '@/lib/db';
import { errorResponse, noStore, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const q = (new URL(req.url).searchParams.get('q') || '').trim();
    const users = await prisma.user.findMany({
      where: q ? { OR: [{ email: { contains: q } }, { name: { contains: q } }] } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        wallet: true,
        _count: { select: { conversations: true, orders: true, apiKeys: true } },
      },
    });
    return ok(
      {
        users: users.map((u) => ({
          id: u.id,
          email: u.email,
          name: u.name,
          role: u.role,
          credits: u.wallet?.balanceCredits ?? 0,
          lifetime: u.wallet?.lifetimeCredits ?? 0,
          conversations: u._count.conversations,
          orders: u._count.orders,
          keys: u._count.apiKeys,
          createdAt: u.createdAt.toISOString(),
          lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
        })),
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
