import { serverEnv } from './env';
import { ApiError } from './api';

export type ChatRole = 'system' | 'user' | 'assistant';
export type ChatMessage = { role: ChatRole; content: string };

function authHeaders(kind: 'master' | 'admin'): Record<string, string> {
  return kind === 'master'
    ? { Authorization: `Bearer ${serverEnv.masterKey}` }
    : { 'X-Admin-Token': serverEnv.adminToken };
}

/**
 * Gateway down / timeout par user ko sirf ek saaf line dikhti hai —
 * URL, stack ya host details kabhi UI me nahi jaate (sirf server log me).
 */
function unreachable(e: unknown): ApiError {
  const name = e instanceof Error ? e.name : '';
  const timedOut = name === 'TimeoutError' || name === 'AbortError';
  console.error('[gateway]', timedOut ? 'timeout' : 'unreachable', serverEnv.apiUrl, e);
  return new ApiError(502, timedOut ? 'Server down — thodi der me dobara try karein.' : 'Server down — thodi der me dobara try karein.', {
    code: 'gateway_down',
  });
}

async function upstream(path: string, init: RequestInit, kind: 'master' | 'admin'): Promise<Response> {
  const url = `${serverEnv.apiUrl}${path}`;
  try {
    return await fetch(url, {
      ...init,
      headers: {
        ...authHeaders(kind),
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers as Record<string, string> | undefined),
      },
      cache: 'no-store',
    });
  } catch (e) {
    throw unreachable(e);
  }
}

async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => '');
  try {
    const j = JSON.parse(text) as Record<string, unknown>;
    const msg = j.error ?? j.detail ?? j.message;
    if (typeof msg === 'string') return msg;
    if (msg) return JSON.stringify(msg);
  } catch {
    /* not JSON */
  }
  return text.slice(0, 500) || res.statusText;
}

async function jsonOrThrow<T>(res: Response, what: string): Promise<T> {
  if (!res.ok) {
    const message = await readError(res);
    throw new ApiError(
      res.status === 401 || res.status === 403 ? 502 : res.status,
      `${what} failed — gateway replied ${res.status} ${res.statusText}: ${message}`,
      { status: res.status, body: message },
    );
  }
  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError(502, `${what} returned a response that is not JSON.`);
  }
}

/** Raw streaming chat completion straight from the EC2 gateway. */
export async function chatCompletion(payload: {
  model: string;
  messages: ChatMessage[];
  stream: boolean;
  temperature?: number;
  max_tokens?: number;
  signal?: AbortSignal;
}): Promise<Response> {
  const { signal, ...body } = payload;
  return upstream(
    '/v1/chat/completions',
    { method: 'POST', body: JSON.stringify(body), signal },
    'master',
  );
}

export type UpstreamModel = { id: string; object?: string; owned_by?: string };

export async function listModels(): Promise<UpstreamModel[]> {
  const res = await upstream('/v1/models', { method: 'GET' }, 'master');
  const data = await jsonOrThrow<{ data?: UpstreamModel[] } | UpstreamModel[]>(res, 'Model list');
  if (Array.isArray(data)) return data;
  return data.data ?? [];
}

export type CreatedKey = { id: string; key: string; name?: string; rpm?: number; daily_requests?: number; daily_tokens?: number };

/** Ask the EC2 gateway to mint a new API key. The raw key is returned exactly once. */
export async function createGatewayKey(input: {
  name: string;
  rpm: number;
  daily_requests: number;
  daily_tokens: number;
}): Promise<CreatedKey> {
  const res = await upstream('/admin/keys', { method: 'POST', body: JSON.stringify(input) }, 'admin');
  const data = await jsonOrThrow<Record<string, unknown>>(res, 'Key creation');
  const id = (data.id ?? data.key_id ?? data.keyId) as string | undefined;
  const key = (data.key ?? data.api_key ?? data.apiKey ?? data.token ?? data.secret) as string | undefined;
  if (!id || !key) {
    throw new ApiError(502, 'The gateway created a key but did not return `id` and `key` in the expected shape.', {
      received: data,
    });
  }
  return {
    id,
    key,
    name: (data.name as string) ?? input.name,
    rpm: (data.rpm as number) ?? input.rpm,
    daily_requests: (data.daily_requests as number) ?? input.daily_requests,
    daily_tokens: (data.daily_tokens as number) ?? input.daily_tokens,
  };
}

export async function listGatewayKeys(): Promise<Record<string, unknown>[]> {
  const res = await upstream('/admin/keys', { method: 'GET' }, 'admin');
  const data = await jsonOrThrow<unknown>(res, 'Key list');
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  const obj = data as Record<string, unknown>;
  const arr = (obj.keys ?? obj.data ?? obj.items) as Record<string, unknown>[] | undefined;
  return Array.isArray(arr) ? arr : [];
}

export async function deleteGatewayKey(keyId: string): Promise<void> {
  const res = await upstream(`/admin/keys/${encodeURIComponent(keyId)}`, { method: 'DELETE' }, 'admin');
  if (!res.ok && res.status !== 404) {
    const message = await readError(res);
    throw new ApiError(res.status, `Revoking the key failed — gateway replied ${res.status}: ${message}`);
  }
}

export type GatewayUsage = Record<string, unknown>;

export async function gatewayUsage(days = 7): Promise<GatewayUsage> {
  const res = await upstream(`/admin/usage?days=${days}`, { method: 'GET' }, 'admin');
  return jsonOrThrow<GatewayUsage>(res, 'Usage report');
}
