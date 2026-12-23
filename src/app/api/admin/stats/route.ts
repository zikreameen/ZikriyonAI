import { prisma } from '@/lib/db';
import { errorResponse, noStore, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    const since = new Date(Date.now() - 7 * 86400_000);

    const [users, paidAgg, pending, submitted, chats, creditsAgg, activeKeys, recentUsage, recentUsers] = await Promise.all([
      prisma.user.count(),
      prisma.order.aggregate({ where: { status: 'paid' }, _sum: { amountInr: true, credits: true } }),
      prisma.order.count({ where: { status: 'pending' } }),
      prisma.order.count({ where: { status: 'submitted' } }),
      prisma.usageLog.count({ where: { createdAt: { gte: since } } }),
      prisma.creditTransaction.aggregate({ where: { kind: 'chat_spend' }, _sum: { delta: true } }),
      prisma.apiKey.count({ where: { status: 'active' } }),
      prisma.usageLog.findMany({ orderBy: { createdAt: 'desc' }, take: 15, include: { user: { select: { email: true } } } }),
      prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 10, include: { wallet: true } }),
    ]);

    return ok(
      {
        totals: {
          users,
          revenueInr: paidAgg._sum.amountInr ?? 0,
          creditsSold: paidAgg._sum.credits ?? 0,
          pendingOrders: pending,
          submittedOrders: submitted,
          chatsLast7Days: chats,
          creditsSpent: Math.abs(creditsAgg._sum.delta ?? 0),
          activeKeys,
        },
        recentUsage: recentUsage.map((u) => ({
          id: u.id,
          email: u.user?.email ?? 'guest',
          model: u.model,
          credits: u.credits,
          tokens: u.promptTokens + u.completionTokens,
          status: u.status,
          error: u.error,
          createdAt: u.createdAt.toISOString(),
        })),
        recentUsers: recentUsers.map((u) => ({
          id: u.id,
          email: u.email,
          name: u.name,
          role: u.role,
          credits: u.wallet?.balanceCredits ?? 0,
          createdAt: u.createdAt.toISOString(),
        })),
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
