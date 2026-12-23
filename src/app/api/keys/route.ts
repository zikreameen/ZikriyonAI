import { prisma } from '@/lib/db';
import { ApiError, errorResponse, noStore, ok, parseBody } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { keyCreateSchema } from '@/lib/validation';
import { createGatewayKey } from '@/lib/zikriyon';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const keys = await prisma.apiKey.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } });
    return ok(
      {
        keys: keys.map((k) => ({
          id: k.id,
          keyId: k.keyId,
          name: k.name,
          prefix: k.prefix,
          rpm: k.rpm,
          dailyRequests: k.dailyRequests,
          dailyTokens: k.dailyTokens,
          status: k.status,
          createdAt: k.createdAt.toISOString(),
          revokedAt: k.revokedAt?.toISOString() ?? null,
        })),
      },
      { headers: noStore() },
    );
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    enforceRateLimit(`keys:create:${user.id}`, 10, 60_000);

    const body = await parseBody(req, keyCreateSchema);
    const activeCount = await prisma.apiKey.count({ where: { userId: user.id, status: 'active' } });
    if (activeCount >= 10) throw new ApiError(429, 'You already have 10 active API keys. Revoke one first.');

    const created = await createGatewayKey({
      name: body.name,
      rpm: body.rpm,
      daily_requests: body.dailyRequests,
      daily_tokens: body.dailyTokens,
    });

    // The raw key is shown to the browser once and never stored.
    const prefix = created.key.slice(0, 11);
    const row = await prisma.apiKey.create({
      data: {
        userId: user.id,
        keyId: created.id,
        name: created.name ?? body.name,
        prefix,
        rpm: created.rpm ?? body.rpm,
        dailyRequests: created.daily_requests ?? body.dailyRequests,
        dailyTokens: created.daily_tokens ?? body.dailyTokens,
      },
    });

    return ok({
      key: {
        id: row.id,
        keyId: row.keyId,
        name: row.name,
        prefix: row.prefix,
        rpm: row.rpm,
        dailyRequests: row.dailyRequests,
        dailyTokens: row.dailyTokens,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
      },
      rawKey: created.key,
      warning: 'Copy this key now. It is shown only once and cannot be recovered.',
    });
  } catch (e) {
    return errorResponse(e);
  }
}
