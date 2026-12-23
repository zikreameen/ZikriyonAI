import { errorResponse, noStore, ok } from '@/lib/api';
import { serverEnv } from '@/lib/env';
import { listModels } from '@/lib/zikriyon';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const configured = serverEnv.model;
    try {
      const models = await listModels();
      return ok(
        {
          models: models.length ? models.map((m) => ({ id: m.id, ownedBy: m.owned_by ?? null })) : [{ id: configured, ownedBy: null }],
          configured,
          gatewayReachable: true,
        },
        { headers: noStore() },
      );
    } catch (e) {
      return ok(
        {
          models: [{ id: configured, ownedBy: null }],
          configured,
          gatewayReachable: false,
          warning: e instanceof Error ? e.message : String(e),
        },
        { headers: noStore() },
      );
    }
  } catch (e) {
    return errorResponse(e);
  }
}
