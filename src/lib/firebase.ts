'use client';

/**
 * Firebase client — config taken from the original public/index.html (project zikriyon-ai),
 * so Google sign-in, Firestore and Realtime Database all run on the same project as before.
 * These keys are public by design (they ship to every browser); access is controlled by the
 * Firebase security rules in firestore.rules / database.rules.json.
 */
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut as fbSignOut, type Auth, type User } from 'firebase/auth';
import { getFirestore, doc, setDoc, serverTimestamp, type Firestore } from 'firebase/firestore';
import { getDatabase, ref, set, onDisconnect, type Database } from 'firebase/database';

export const firebaseConfig = {
  apiKey: 'AIzaSyDgw9dU2t4tU6PJurnbd6QhtDavh9ZtuMQ',
  authDomain: 'zikriyon-ai.firebaseapp.com',
  projectId: 'zikriyon-ai',
  storageBucket: 'zikriyon-ai.firebasestorage.app',
  messagingSenderId: '918029074446',
  appId: '1:918029074446:web:eb752a982444456eb87c5f',
};

let app: FirebaseApp | null = null;
let authInst: Auth | null = null;
let dbInst: Firestore | null = null;
let rtdbInst: Database | null = null;

function ensureApp(): FirebaseApp {
  if (!app) app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  return app;
}

export function getFbAuth(): Auth {
  if (!authInst) authInst = getAuth(ensureApp());
  return authInst;
}

export function getDb(): Firestore {
  if (!dbInst) dbInst = getFirestore(ensureApp());
  return dbInst;
}

export function getRtdb(): Database {
  if (!rtdbInst) rtdbInst = getDatabase(ensureApp());
  return rtdbInst;
}

/** Google popup → Firebase ID token → our own HttpOnly session cookie. */
export async function signInWithGoogle(): Promise<{ ok: boolean; error?: string; user?: User }> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(getFbAuth(), provider);
    const idToken = await cred.user.getIdToken();

    const res = await fetch('/api/auth/firebase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) return { ok: false, error: data.error ?? `Sign-in failed (${res.status})` };

    await mirrorUser(cred.user);
    return { ok: true, user: cred.user };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: msg.replace('Firebase: ', '') };
  }
}

/** Optional client-side mirror so Firestore/RTDB hold the same profile as Postgres. */
export async function mirrorUser(user: User): Promise<void> {
  try {
    await setDoc(
      doc(getDb(), 'users', user.uid),
      {
        uid: user.uid,
        email: user.email,
        name: user.displayName,
        photoUrl: user.photoURL,
        provider: 'google',
        lastSeenAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch {
    /* rules or offline — Postgres remains the source of truth */
  }
}

/** Presence in Realtime Database: /status/{uid} = online, cleared on disconnect. */
export async function startPresence(user: User): Promise<void> {
  try {
    const statusRef = ref(getRtdb(), `status/${user.uid}`);
    await set(statusRef, { state: 'online', at: Date.now(), email: user.email ?? null });
    await onDisconnect(statusRef).set({ state: 'offline', at: Date.now(), email: user.email ?? null });
  } catch {
    /* RTDB disabled or rules deny — non-fatal */
  }
}

export async function signOutEverywhere(): Promise<void> {
  try {
    await fbSignOut(getFbAuth());
  } catch {
    /* ignore */
  }
  await fetch('/api/auth/logout', { method: 'POST' });
}
