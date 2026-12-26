import { prisma } from '@/lib/db';
import { errorResponse, noStore, ok, parseBody } from '@/lib/api';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { serverEnv } from '@/lib/env';
import { instructionsSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getCurrentUser();
    let customInstructions: string | null = null;
    if (user) {
      const row = await prisma.user.findUnique({ where: { id: user.id }, select: { customInstructions: true } });
      customInstructions = row?.customInstructions ?? null;
    }
    return ok(
      {
        user,
        customInstructions,
        guestDailyMessages: serverEnv.guestDailyMessages,
        model: serverEnv.model,
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}

/** Settings → Custom instructions save karta hai. */
export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await parseBody(req, instructionsSchema);
    const value = body.customInstructions?.trim() ? body.customInstructions.trim().slice(0, 1500) : null;
    await prisma.user.update({ where: { id: user.id }, data: { customInstructions: value } });
    return ok({ customInstructions: value });
  } catch (e) {
    return errorResponse(e);
  }
}
