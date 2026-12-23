import { prisma } from '@/lib/db';
import { ApiError, errorResponse, ok, parseBody } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { studentSchema } from '@/lib/validation';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const reqs = await prisma.studentVerification.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } });
    return ok({
      requests: reqs.map((r) => ({
        id: r.id,
        college: r.college,
        course: r.course,
        year: r.year,
        status: r.status,
        note: r.note,
        createdAt: r.createdAt.toISOString(),
        reviewedAt: r.reviewedAt?.toISOString() ?? null,
      })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    enforceRateLimit(`student:${user.id}`, 3, 60 * 60_000);

    const body = await parseBody(req, studentSchema);
    const pending = await prisma.studentVerification.findFirst({ where: { userId: user.id, status: 'pending' } });
    if (pending) throw new ApiError(409, 'You already have a student verification waiting for review.');

    const created = await prisma.studentVerification.create({
      data: {
        userId: user.id,
        fullName: body.fullName,
        college: body.college,
        course: body.course,
        year: body.year,
        studentEmail: body.studentEmail,
        proofUrl: body.proofUrl || null,
      },
    });
    return ok({ request: { id: created.id, status: created.status } });
  } catch (e) {
    return errorResponse(e);
  }
}
