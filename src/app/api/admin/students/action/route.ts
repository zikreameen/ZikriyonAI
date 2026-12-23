import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, errorResponse, ok, parseBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  id: z.string().min(3),
  action: z.enum(['approve', 'reject']),
  note: z.string().trim().max(300).optional(),
});

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const { id, action, note } = await parseBody(req, schema);
    const row = await prisma.studentVerification.findUnique({ where: { id } });
    if (!row) throw new ApiError(404, 'Request not found.');
    const updated = await prisma.studentVerification.update({
      where: { id },
      data: { status: action === 'approve' ? 'approved' : 'rejected', note: note ?? null, reviewedAt: new Date() },
    });
    return ok({ request: { id: updated.id, status: updated.status } });
  } catch (e) {
    return errorResponse(e);
  }
}
