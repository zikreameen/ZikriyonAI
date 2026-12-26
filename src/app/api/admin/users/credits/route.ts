import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, errorResponse, ok, parseBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { creditWallet, debitWallet, getBalance } from '@/lib/credits';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  identifier: z.string().trim().min(1, 'Email ya User ID daalo').max(120),
  amount: z
    .number()
    .int('Amount poora number hona chahiye')
    .refine((n) => n !== 0, 'Amount 0 nahi ho sakta')
    .refine((n) => Math.abs(n) <= 1_000_000, 'Amount bahut bada hai (max 10,00,000)'),
  reason: z.string().trim().max(200).optional(),
});

/** Manual admin credit adjust: positive = grant, negative = deduct. identifier = email ya userId. */
export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await parseBody(req, schema);
    const identifier = body.identifier.trim();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ id: identifier }, { email: { equals: identifier, mode: 'insensitive' } }],
      },
      select: { id: true, email: true },
    });
    if (!user) throw new ApiError(404, `Koi user nahi mila: "${identifier}"`);

    const note = body.reason?.trim() ? body.reason.trim().slice(0, 200) : `Admin adjust by ${admin.email}`;

    let balance: number;
    if (body.amount > 0) {
      balance = await creditWallet(user.id, body.amount, 'admin_grant', { note, refId: admin.id });
    } else {
      try {
        balance = await debitWallet(user.id, Math.abs(body.amount), 'admin_deduct', { note, refId: admin.id });
      } catch (e) {
        if (e instanceof ApiError && e.status === 402) {
          const current = await getBalance(user.id);
          throw new ApiError(400, `User ke paas sirf ${current} credits hain — utna hi deduct ho sakta hai.`);
        }
        throw e;
      }
    }

    console.log('[admin] credits adjusted', { admin: admin.email, user: user.email, amount: body.amount, note });

    return ok({
      userId: user.id,
      email: user.email,
      amount: body.amount,
      balanceCredits: balance,
      reason: note,
      kind: body.amount > 0 ? 'admin_grant' : 'admin_deduct',
    });
  } catch (e) {
    return errorResponse(e);
  }
}
