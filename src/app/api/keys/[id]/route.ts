import { prisma } from '@/lib/db';
import { ApiError, errorResponse, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { deleteGatewayKey } from '@/lib/zikriyon';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const key = await prisma.apiKey.findFirst({ where: { id: params.id, userId: user.id } });
    if (!key) throw new ApiError(404, 'API key not found.');
    if (key.status === 'revoked') return ok({ ok: true, alreadyRevoked: true });

    await deleteGatewayKey(key.keyId);
    await prisma.apiKey.update({
      where: { id: key.id },
      data: { status: 'revoked', revokedAt: new Date() },
    });
    return ok({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
