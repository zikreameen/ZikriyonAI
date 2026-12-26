import { randomBytes } from 'crypto';
import { prisma } from '@/lib/db';
import { ApiError, errorResponse, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function own(userId: string, id: string) {
  const c = await prisma.conversation.findFirst({ where: { id, userId } });
  if (!c) throw new ApiError(404, 'Conversation not found.');
  return c;
}

/** Read-only public link banao (agar pehle se hai to wahi wapas). */
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const c = await own(user.id, params.id);
    let token = c.shareToken;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await prisma.conversation.update({ where: { id: c.id }, data: { shareToken: token } });
    }
    return ok({ token, url: `/share/${token}` });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Share link revoke. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    await own(user.id, params.id);
    await prisma.conversation.update({ where: { id: params.id }, data: { shareToken: null } });
    return ok({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
