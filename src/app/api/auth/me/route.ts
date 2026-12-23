import { errorResponse, noStore, ok } from '@/lib/api';
import { getCurrentUser } from '@/lib/auth';
import { serverEnv } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getCurrentUser();
    return ok(
      {
        user,
        guestDailyMessages: serverEnv.guestDailyMessages,
        model: serverEnv.model,
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
