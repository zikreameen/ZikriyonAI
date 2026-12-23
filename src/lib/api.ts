import { NextResponse } from 'next/server';
import { ZodError, type ZodType, type ZodTypeDef } from 'zod';
import { MissingEnvError } from './env';

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
    this.name = 'ApiError';
  }
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data as object, init);
}

export function errorResponse(e: unknown) {
  if (e instanceof ApiError) {
    return NextResponse.json({ error: e.message, details: e.details ?? null }, { status: e.status });
  }
  if (e instanceof ZodError) {
    const first = e.issues[0];
    return NextResponse.json(
      { error: first ? `${first.path.join('.') || 'input'}: ${first.message}` : 'Invalid input', details: e.flatten() },
      { status: 422 },
    );
  }
  if (e instanceof MissingEnvError) {
    return NextResponse.json({ error: e.message, code: 'missing_env' }, { status: 500 });
  }
  console.error('[api] unhandled', e);
  // Never leak driver/SQL internals to the browser in production; keep them in the server log.
  const detail = e instanceof Error ? e.message : 'Internal server error';
  const message =
    process.env.NODE_ENV === 'production'
      ? 'Something went wrong on our side. Please try again in a moment.'
      : detail;
  return NextResponse.json({ error: message, detail: process.env.NODE_ENV === 'production' ? undefined : detail }, { status: 500 });
}

export async function parseBody<T>(
  req: Request,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: ZodType<T, ZodTypeDef, any>,
): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, 'Request body must be valid JSON.');
  }
  return schema.parse(raw);
}

export function getIp(req: Request): string {
  const h = req.headers;
  const fwd = h.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return h.get('x-real-ip') || h.get('cf-connecting-ip') || '127.0.0.1';
}

export function noStore(headers: Record<string, string> = {}) {
  return { 'Cache-Control': 'no-store, max-age=0', ...headers };
}
