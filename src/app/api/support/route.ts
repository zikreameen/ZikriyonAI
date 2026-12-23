import { prisma } from '@/lib/db';
import { errorResponse, getIp, ok, parseBody } from '@/lib/api';
import { getCurrentUser } from '@/lib/auth';
import { ticketSchema } from '@/lib/validation';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const ip = getIp(req);
    enforceRateLimit(`support:${ip}`, 5, 60 * 60_000);

    const user = await getCurrentUser();
    const body = await parseBody(req, ticketSchema);

    const ticket = await prisma.supportTicket.create({
      data: {
        userId: user?.id ?? null,
        name: body.name,
        email: body.email,
        type: body.type,
        orderId: body.orderId || null,
        message: body.message,
      },
    });
    return ok({ ticket: { id: ticket.id, status: ticket.status } });
  } catch (e) {
    return errorResponse(e);
  }
}
