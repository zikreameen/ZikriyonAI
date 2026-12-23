import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, errorResponse, noStore, ok, parseBody } from '@/lib/api';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  emoji: z.string().trim().max(24).optional(),
  instructions: z.string().trim().max(2000).nullable().optional(),
});

async function own(userId: string, id: string) {
  const p = await prisma.project.findFirst({ where: { id, userId } });
  if (!p) throw new ApiError(404, 'Project not found.');
  return p;
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const p = await own(user.id, params.id);
    const chats = await prisma.conversation.findMany({
      where: { projectId: p.id, userId: user.id },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, title: true, updatedAt: true, _count: { select: { messages: true } } },
    });
    return ok(
      {
        project: { id: p.id, name: p.name, emoji: p.emoji, instructions: p.instructions },
        chats: chats.map((c) => ({
          id: c.id,
          title: c.title,
          messages: c._count.messages,
          updatedAt: c.updatedAt.toISOString(),
        })),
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
    const body = await parseBody(req, patchSchema);
    const p = await prisma.project.update({ where: { id: params.id }, data: body });
    return ok({ project: { id: p.id, name: p.name, emoji: p.emoji, instructions: p.instructions } });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    await own(user.id, params.id);
    await prisma.project.delete({ where: { id: params.id } });
    return ok({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
