import { prisma } from '@/lib/db';
import { errorResponse, noStore, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const status = new URL(req.url).searchParams.get('status') || 'pending';
    const rows = await prisma.studentVerification.findMany({
      where: status === 'all' ? {} : { status },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: { select: { email: true } } },
    });
    return ok(
      {
        status,
        requests: rows.map((r) => ({
          id: r.id,
          email: r.user.email,
          fullName: r.fullName,
          college: r.college,
          course: r.course,
          year: r.year,
          studentEmail: r.studentEmail,
          proofUrl: r.proofUrl,
          status: r.status,
          note: r.note,
          createdAt: r.createdAt.toISOString(),
        })),
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
