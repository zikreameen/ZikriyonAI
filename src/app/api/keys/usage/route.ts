import { prisma } from '@/lib/db';
import { errorResponse, noStore, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { gatewayUsage } from '@/lib/zikriyon';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Row = Record<string, unknown>;

function pickArray(usage: unknown): Row[] {
  if (Array.isArray(usage)) return usage as Row[];
  const obj = usage as Row;
  for (const key of ['keys', 'data', 'items', 'usage', 'per_key']) {
    const v = obj?.[key];
    if (Array.isArray(v)) return v as Row[];
  }
  return [];
}

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const days = Math.min(30, Math.max(1, Number(new URL(req.url).searchParams.get('days') || 7)));

    const myKeys = await prisma.apiKey.findMany({ where: { userId: user.id } });
    const byKeyId = new Map(myKeys.map((k) => [k.keyId, k]));

    const usage = await gatewayUsage(days);
    const rows = pickArray(usage)
      .map((r) => {
        const id = String(r.id ?? r.key_id ?? r.keyId ?? '');
        const mine = byKeyId.get(id);
        if (!mine) return null;
        return {
          keyId: mine.keyId,
          name: mine.name,
          prefix: mine.prefix,
          status: mine.status,
          requests: Number(r.requests ?? r.request_count ?? r.calls ?? 0),
          tokens: Number(r.tokens ?? r.total_tokens ?? 0),
          lastUsedAt: (r.last_used ?? r.last_used_at ?? null) as string | null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return ok({ days, usage: rows, raw: rows.length ? undefined : usage }, { headers: noStore() });
  } catch (e) {
    return errorResponse(e);
  }
}
