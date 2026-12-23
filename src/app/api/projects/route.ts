import { z } from 'zod';
import { prisma } from '@/lib/db';
import { errorResponse, noStore, ok, parseBody } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  name: z.string().trim().min(1, 'Project ka naam likho').max(60),
  emoji: z.string().trim().max(24).optional(),
  instructions: z.string().trim().max(2000).optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const projects = await prisma.project.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { conversations: true } } },
    });
    return ok(
      {
        projects: projects.map((p) => ({
          id: p.id,
          name: p.name,
          emoji: p.emoji,
          instructions: p.instructions,
          chats: p._count.conversations,
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        })),
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    enforceRateLimit(`projects:${user.id}`, 20, 60_000);
    const body = await parseBody(req, createSchema);
    const count = await prisma.project.count({ where: { userId: user.id } });
    if (count >= 50) return ok({ error: 'Project limit (50) reach ho gaya.' }, { status: 400 });

    const p = await prisma.project.create({
      data: { userId: user.id, name: body.name, emoji: body.emoji || 'folder', instructions: body.instructions ?? null },
    });
    return ok({ project: { id: p.id, name: p.name, emoji: p.emoji, chats: 0, createdAt: p.createdAt.toISOString() } });
  } catch (e) {
    return errorResponse(e);
  }
}
