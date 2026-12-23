import { prisma } from '@/lib/db';
import { ApiError, errorResponse, noStore, ok, parseBody } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { renameSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function own(userId: string, id: string) {
  const c = await prisma.conversation.findFirst({ where: { id, userId } });
  if (!c) throw new ApiError(404, 'Conversation not found.');
  return c;
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const c = await own(user.id, params.id);
    const messages = await prisma.message.findMany({
      where: { conversationId: c.id },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        role: true,
        content: true,
        model: true,
        credits: true,
        promptTokens: true,
        completionTokens: true,
        createdAt: true,
      },
    });
    return ok(
      {
        conversation: { id: c.id, title: c.title, model: c.model, updatedAt: c.updatedAt.toISOString() },
        messages: messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })),
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    await own(user.id, params.id);
    const { title } = await parseBody(req, renameSchema);
    const c = await prisma.conversation.update({ where: { id: params.id }, data: { title } });
    return ok({ conversation: { id: c.id, title: c.title } });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    await own(user.id, params.id);
    await prisma.conversation.delete({ where: { id: params.id } });
    return ok({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
