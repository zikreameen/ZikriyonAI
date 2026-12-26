import { prisma } from '@/lib/db';
import { errorResponse, noStore, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const items = await prisma.conversation.findMany({
      where: { userId: user.id, archived: false },
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
      take: 100,
      select: {
        id: true,
        title: true,
        model: true,
        projectId: true,
        pinned: true,
        shareToken: true,
        updatedAt: true,
        createdAt: true,
        _count: { select: { messages: true } },
      },
    });
    return ok(
      {
        conversations: items.map((c) => ({
          id: c.id,
          title: c.title,
          model: c.model,
          projectId: c.projectId,
          pinned: c.pinned,
          shareToken: c.shareToken,
          updatedAt: c.updatedAt.toISOString(),
          createdAt: c.createdAt.toISOString(),
          messages: c._count.messages,
        })),
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST() {
  try {
    const user = await requireUser();
    const c = await prisma.conversation.create({
      data: { userId: user.id, title: 'New chat', model: process.env.ZIKRIYON_MODEL || 'zikriyonai-7b' },
    });
    return ok({ conversation: { id: c.id, title: c.title, model: c.model } });
  } catch (e) {
    return errorResponse(e);
  }
}
