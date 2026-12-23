import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  initializeAuth,
  signInWithCredential,
  signOut as fbSignOut,
  type Auth,
} from 'firebase/auth';
// react-native persistence helper is exported at runtime (types lag behind)
import * as firebaseAuth from 'firebase/auth';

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

function ensureApp(): FirebaseApp {
  if (!app) app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  return app;
}

export function getFbAuth(): Auth {
  if (authInst) return authInst;
  const a = ensureApp();
  const persistence = (firebaseAuth as unknown as {
    getReactNativePersistence?: (storage: unknown) => unknown;
  }).getReactNativePersistence;

  if (persistence) {
    authInst = initializeAuth(a, { persistence: persistence(AsyncStorage) as never });
  } else {
    // fallback (older/newer SDK layout): default persistence
    authInst = getAuth(a);
  }
  return authInst;
}

/**
 * Google id_token (expo-auth-session) -> Firebase credential -> Firebase ID token.
 * Firebase ID token is what our backend verifies (aud = project id).
 */
export async function exchangeGoogleToken(idToken: string): Promise<string> {
  const cred = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(getFbAuth(), cred);
  return result.user.getIdToken();
}

export async function fbSignOutAll(): Promise<void> {
  try {
    await fbSignOut(getFbAuth());
  } catch {
    /* ignore */
  }
}
