import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

export const BASE_URL =
  process.env.EXPO_PUBLIC_APP_URL ||
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ||
  'https://zikriyonai.zeaipc.in';

const COOKIE_KEY = 'zik_session_cookie';
let cookieCache: string | null = null;

async function getCookie(): Promise<string | null> {
  if (cookieCache !== null) return cookieCache || null;
  const stored = await AsyncStorage.getItem(COOKIE_KEY);
  cookieCache = stored ?? '';
  return stored;
}

async function storeCookieFrom(headers: { get(name: string): string | null }): Promise<void> {
  const raw = headers.get('set-cookie') || headers.get('Set-Cookie');
  if (!raw) return;
  const match = /zik_session=[^;]+/.exec(raw);
  if (match) {
    cookieCache = match[0];
    await AsyncStorage.setItem(COOKIE_KEY, match[0]);
  }
}

export async function clearCookie(): Promise<void> {
  cookieCache = '';
  await AsyncStorage.removeItem(COOKIE_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cookie = await getCookie();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  await storeCookieFrom(res.headers);

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text.slice(0, 300) };
  }
  if (!res.ok) {
    const msg = (data as { error?: string })?.error || `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

/* ---------------- auth ---------------- */

export type User = {
  id: string;
  email: string;
  name: string | null;
  role: 'USER' | 'ADMIN';
  credits: number;
  referralCode?: string;
  createdAt?: string;
};

export const authApi = {
  me: () => api<{ user: User | null; guestDailyMessages: number; model: string }>('/api/auth/me'),
  login: (email: string, password: string) =>
    api<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  signup: (name: string, email: string, password: string, referral?: string) =>
    api<{ user: User }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, referral }),
    }),
  logout: async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } finally {
      await clearCookie();
    }
  },
};

/* ---------------- chat ---------------- */

export type Conversation = { id: string; title: string; updatedAt: string; messages: number };

export const chatApi = {
  conversations: () => api<{ conversations: Conversation[] }>('/api/conversations'),
  history: (id: string) =>
    api<{ conversation: { id: string; title: string }; messages: { id: string; role: string; content: string; credits: number }[] }>(
      `/api/conversations/${id}`,
    ),
  remove: (id: string) => api<{ ok: boolean }>(`/api/conversations/${id}`, { method: 'DELETE' }),
  models: () => api<{ models: { id: string }[]; configured: string; gatewayReachable: boolean; warning?: string }>('/api/models'),
};

export type StreamEvent =
  | { type: 'meta'; conversationId?: string }
  | { type: 'delta'; text: string }
  | { type: 'done'; credits?: number; balance?: number; guestRemaining?: number }
  | { type: 'error'; message: string };

/**
 * RN's fetch cannot read a streaming body, so SSE goes through XMLHttpRequest
 * and is parsed from incremental `onprogress` chunks.
 */
export async function streamChat(
  body: { message: string; conversationId?: string | null; model?: string; projectId?: string | null },
  onEvent: (e: StreamEvent) => void,
): Promise<void> {
  const cookie = await getCookie();
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let seen = 0;
    let buffer = '';

    xhr.open('POST', `${BASE_URL}/api/chat`);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Accept', 'text/event-stream');
    if (cookie) xhr.setRequestHeader('Cookie', cookie);

    xhr.onprogress = () => {
      const chunk = xhr.responseText.slice(seen);
      seen = xhr.responseText.length;
      buffer += chunk;
      const frames = buffer.split('\n\n');
      buffer = frames.pop() ?? '';
      for (const frame of frames) {
        const line = frame.split('\n').find((l) => l.startsWith('data:'));
        if (!line) continue;
        try {
          onEvent(JSON.parse(line.slice(5).trim()) as StreamEvent);
        } catch {
          /* keep-alive */
        }
      }
    };

    xhr.onerror = () => reject(new ApiError(0, 'Network error — connection check karo.'));
    xhr.onload = () => {
      if (xhr.status >= 400) {
        try {
          const j = JSON.parse(xhr.responseText) as { error?: string };
          reject(new ApiError(xhr.status, j.error ?? `Request failed (${xhr.status})`));
        } catch {
          reject(new ApiError(xhr.status, `Request failed (${xhr.status})`));
        }
        return;
      }
      resolve();
    };

    xhr.send(JSON.stringify(body));
  });
}

/* ---------------- keys / billing / admin ---------------- */

export type ApiKey = {
  id: string;
  name: string;
  prefix: string;
  rpm: number;
  dailyRequests: number;
  dailyTokens: number;
  status: string;
  createdAt: string;
};

export const keysApi = {
  list: () => api<{ keys: ApiKey[] }>('/api/keys'),
  create: (input: { name: string; rpm: number; dailyRequests: number; dailyTokens: number }) =>
    api<{ key: ApiKey; rawKey: string }>('/api/keys', { method: 'POST', body: JSON.stringify(input) }),
  revoke: (id: string) => api<{ ok: boolean }>(`/api/keys/${id}`, { method: 'DELETE' }),
  usage: () =>
    api<{ usage: { keyId: string; name: string; requests: number; tokens: number; lastUsedAt: string | null }[] }>(
      '/api/keys/usage?days=7',
    ),
};

export type Plan = {
  id: string;
  name: string;
  group: string;
  price: number | null;
  credits: number;
  period?: string;
  modeText?: string;
  validityDays?: number | null;
};

export const billingApi = {
  catalog: () => api<{ groups: { id: string; label: string }[]; plans: Plan[] }>('/api/billing/catalog'),
  overview: () =>
    api<{
      balance: number;
      dailyRewardCredits: number;
      dailyRewardAvailable: boolean;
      referral: { code: string; invited: number };
      orders: { id: string; orderId: string; name: string; amountInr: number; credits: number; status: string; utr: string | null }[];
      transactions: { id: string; delta: number; note: string | null; createdAt: string }[];
      upiId: string;
    }>('/api/billing/overview'),
  order: (planId: string) =>
    api<{
      order: { orderId: string; name: string; amountInr: number; credits: number };
      payment: { upiId: string; upiLink: string; qr: string; note: string };
    }>('/api/billing/order', { method: 'POST', body: JSON.stringify({ planId }) }),
  submitUtr: (orderId: string, utr: string) =>
    api<{ message: string }>('/api/billing/submit-utr', { method: 'POST', body: JSON.stringify({ orderId, utr }) }),
  dailyReward: () => api<{ message: string; balance?: number }>('/api/billing/daily-reward', { method: 'POST' }),
  claimFree: (planId: string) =>
    api<{ order: { orderId: string; credits: number }; balance: number }>('/api/billing/claim-free', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),
  requestAccess: (input: { name: string; email: string; planId: string; planName: string; price: number | null }) =>
    api<{ ticket: { id: string } }>('/api/support', {
      method: 'POST',
      body: JSON.stringify({
        name: input.name,
        email: input.email,
        type: 'sales',
        message: `Access request: ${input.planName} (${input.planId}) — ${
          input.price !== null ? `₹${input.price}` : 'custom pricing'
        }. Please enable it on my account.`,
      }),
    }),
};

export type AdminOrder = {
  id: string;
  orderId: string;
  buyer: string;
  name: string;
  amountInr: number;
  credits: number;
  status: string;
  utr: string | null;
  createdAt: string;
};

export const adminApi = {
  stats: () =>
    api<{ totals: Record<string, number>; recentUsage: { id: string; email: string; model: string; credits: number; status: string }[] }>(
      '/api/admin/stats',
    ),
  orders: (status: string) => api<{ orders: AdminOrder[] }>(`/api/admin/orders?status=${status}`),
  act: (orderId: string, action: 'approve' | 'reject', reason?: string) =>
    api<{ ok: boolean; alreadyPaid?: boolean }>('/api/admin/orders/action', {
      method: 'POST',
      body: JSON.stringify({ orderId, action, reason }),
    }),
};

export type Project = { id: string; name: string; emoji: string; chats: number; updatedAt?: string };

export const projectsApi = {
  list: () => api<{ projects: Project[] }>('/api/projects'),
  create: (name: string) => api<{ project: Project }>('/api/projects', { method: 'POST', body: JSON.stringify({ name }) }),
  chats: (id: string) =>
    api<{ project: { id: string; name: string }; chats: { id: string; title: string; messages: number }[] }>(
      `/api/projects/${id}`,
    ),
  remove: (id: string) => api<{ ok: boolean }>(`/api/projects/${id}`, { method: 'DELETE' }),
};

export const PUBLIC_API_BASE = 'https://api.zikriyonai.zeaipc.in/v1';
