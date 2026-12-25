import { serverEnv } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TIMEOUT_MS = 3000;

/**
 * EC2 gateway ka live status. Server-side ping (3s timeout) — gateway ka URL
 * client ko kabhi nahi jaata, sirf online/sleeping + latency.
 */
export async function GET() {
  const checkedAt = new Date().toISOString();
  const started = Date.now();

  try {
    const res = await fetch(`${serverEnv.apiUrl}/health`, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`health ${res.status}`);
    return Response.json(
      { status: 'online', latencyMs: Date.now() - started, checkedAt },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch {
    // down / sleeping / timeout — details server log me, client ko sirf status
    return Response.json(
      { status: 'sleeping', latencyMs: null, checkedAt },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  }
}
