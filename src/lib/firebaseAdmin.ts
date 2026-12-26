import { SignJWT, importPKCS8 } from 'jose';
import { serverEnv } from './env';

/**
 * Server-side Firebase mirror (Firestore + Realtime Database) — har user ki chat
 * Postgres ke saath-saath Firebase me bhi save hoti hai.
 *
 * Auth: service account JWT → OAuth2 access token (koi Admin SDK package nahi).
 * Env: FIREBASE_SERVICE_ACCOUNT (poora JSON, ek line me) YA
 *      FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY (+ optional FIREBASE_DATABASE_URL).
 * Agar service account nahi hai to ye functions chup-chaap no-op hote hain — chat
 * Postgres me normal chalta rehta hai.
 */

type ServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
  databaseURL?: string;
};

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (raw) {
    try {
      const j = JSON.parse(raw) as Partial<ServiceAccount>;
      if (j.client_email && j.private_key) {
        return {
          project_id: j.project_id || serverEnv.firebaseProjectId,
          client_email: j.client_email,
          private_key: j.private_key.replace(/\\n/g, '\n'),
          databaseURL: j.databaseURL,
        };
      }
    } catch {
      console.error('[firebaseAdmin] FIREBASE_SERVICE_ACCOUNT JSON parse fail');
    }
  }
  const email = process.env.FIREBASE_CLIENT_EMAIL;
  const key = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (email && key) {
    return {
      project_id: serverEnv.firebaseProjectId,
      client_email: email,
      private_key: key,
      databaseURL: process.env.FIREBASE_DATABASE_URL,
    };
  }
  return null;
}

export function firebaseMirrorEnabled(): boolean {
  return Boolean(serviceAccount());
}

let tokenCache: { token: string; expiresAt: number } | null = null;

async function accessToken(sa: ServiceAccount): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) return tokenCache.token;

  const now = Math.floor(Date.now() / 1000);
  const key = await importPKCS8(sa.private_key, 'RS256');
  const assertion = await new SignJWT({
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.database',
  })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(sa.client_email)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!res.ok) throw new Error(`firebase token ${res.status}`);
  const d = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: d.access_token, expiresAt: Date.now() + (d.expires_in ?? 3600) * 1000 };
  return d.access_token;
}

/* ---------- Firestore REST value conversion ---------- */
type FsValue = Record<string, unknown>;
function fsValue(v: unknown): FsValue {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fsValue) } };
  return { mapValue: { fields: fsFields(v as Record<string, unknown>) } };
}
function fsFields(obj: Record<string, unknown>): Record<string, FsValue> {
  const out: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj)) out[k] = fsValue(v);
  return out;
}

async function fsPatch(sa: ServiceAccount, token: string, path: string, data: Record<string, unknown>): Promise<void> {
  const url = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents/${path}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: fsFields(data) }),
  });
  if (!res.ok) throw new Error(`firestore PATCH ${path} ${res.status}`);
}

async function fsDelete(sa: ServiceAccount, token: string, path: string): Promise<void> {
  const url = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents/${path}`;
  await fetch(url, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
}

async function rtdbPut(sa: ServiceAccount, token: string, path: string, data: unknown): Promise<void> {
  const base = sa.databaseURL || `https://${sa.project_id}-default-rtdb.firebaseio.com`;
  const url = `${base.replace(/\/$/, '')}/${path}.json?access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  if (!res.ok) throw new Error(`rtdb PUT ${path} ${res.status}`);
}

export type MirrorMessage = { id: string; role: string; content: string; createdAt: string | number | Date; credits?: number };

/** Ek chat (doc + messages) Firestore aur RTDB dono me likhta hai. */
export async function mirrorChatToFirebase(
  userId: string,
  chat: { id: string; title: string; model?: string | null; updatedAt?: string | number | Date },
  messages?: MirrorMessage[],
): Promise<void> {
  const sa = serviceAccount();
  if (!sa) return;
  try {
    const token = await accessToken(sa);
    const updatedAt = new Date(chat.updatedAt ?? Date.now()).getTime();
    const chatDoc: Record<string, unknown> = {
      id: chat.id,
      title: chat.title,
      model: chat.model ?? 'zikriyonai-7b',
      updatedAt,
      updatedAtIso: new Date(updatedAt).toISOString(),
    };
    if (messages) chatDoc.messageCount = messages.length;

    await fsPatch(sa, token, `users/${userId}/chats/${chat.id}`, chatDoc);
    if (!messages) return; // rename/meta-only update

    for (const m of messages) {
      const createdAt = new Date(m.createdAt).getTime();
      await fsPatch(sa, token, `users/${userId}/chats/${chat.id}/messages/${m.id}`, {
        id: m.id,
        role: m.role,
        content: m.content,
        credits: m.credits ?? 0,
        createdAt,
      });
    }

    // Realtime Database: chat meta + messages
    const rtdbMessages: Record<string, unknown> = {};
    for (const m of messages) {
      rtdbMessages[m.id] = { role: m.role, content: m.content, credits: m.credits ?? 0, createdAt: new Date(m.createdAt).getTime() };
    }
    await rtdbPut(sa, token, `users/${userId}/chats/${chat.id}`, {
      id: chat.id,
      title: chat.title,
      model: chat.model ?? 'zikriyonai-7b',
      messageCount: messages.length,
      updatedAt,
      messages: rtdbMessages,
    });
  } catch (e) {
    console.error('[firebaseAdmin] mirror failed', e);
  }
}

export async function deleteChatFromFirebase(userId: string, chatId: string): Promise<void> {
  const sa = serviceAccount();
  if (!sa) return;
  try {
    const token = await accessToken(sa);
    await fsDelete(sa, token, `users/${userId}/chats/${chatId}`);
    await rtdbPut(sa, token, `users/${userId}/chats/${chatId}`, null);
  } catch (e) {
    console.error('[firebaseAdmin] delete failed', e);
  }
}
