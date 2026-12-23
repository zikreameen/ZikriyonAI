import { errorResponse, noStore, ok } from '@/lib/api';
import { GROUPS, PLANS, planCredits } from '@/lib/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Read-only catalog for clients that are not the web app (the React Native app).
 * Only public fields leave the server.
 */
export async function GET() {
  try {
    const plans = PLANS.map((p) => ({
      id: p.id,
      name: p.name,
      group: p.group,
      kind: p.kind,
      price: typeof p.price === 'number' ? p.price : null,
      credits: planCredits(p),
      period: p.period ?? 'once',
      validityDays: p.validityDays ?? null,
      modeText: p.modeText ?? null,
      badge: p.badge ?? null,
    }));
    return ok(
      { groups: GROUPS.map((g) => ({ id: g.id, label: g.label })), plans },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
