import { useCallback, useEffect, useState } from 'react';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { useIdTokenAuthRequest } from 'expo-auth-session/providers/google';
import { api, type User } from './api';
import { exchangeGoogleToken } from './firebase';

WebBrowser.maybeCompleteAuthSession();

type Extra = {
  googleWebClientId?: string;
  googleAndroidClientId?: string;
};

/** Native Google sign-in: expo-auth-session -> Firebase credential -> our session cookie. */
export function useGoogleSignIn(onUser: (u: User) => void) {
  const extra = (Constants.expoConfig?.extra ?? {}) as Extra;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [request, response, promptAsync] = useIdTokenAuthRequest({
    androidClientId: extra.googleAndroidClientId,
    webClientId: extra.googleWebClientId,
    scopes: ['profile', 'email'],
  });

  useEffect(() => {
    if (!response) return;
    if (response.type === 'error') {
      setError(response.error?.message || 'Google sign-in fail hua.');
      setBusy(false);
      return;
    }
    if (response.type !== 'success') {
      if (response.type === 'dismiss') setBusy(false);
      return;
    }

    const idToken = response.params?.id_token ?? response.authentication?.idToken;
    if (!idToken) {
      setError('Google se id_token nahi mila (client ID ya SHA-1 check karo).');
      setBusy(false);
      return;
    }

    (async () => {
      try {
        const firebaseToken = await exchangeGoogleToken(idToken);
        const d = await api<{ user: User }>('/api/auth/firebase', {
          method: 'POST',
          body: JSON.stringify({ idToken: firebaseToken }),
        });
        onUser(d.user);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Google sign-in fail hua.');
      } finally {
        setBusy(false);
      }
    })();
  }, [response, onUser]);

  const signIn = useCallback(async () => {
    setError('');
    setBusy(true);
    try {
      await promptAsync();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Google prompt open nahi hua.');
      setBusy(false);
    }
  }, [promptAsync]);

  return { signIn, busy, error, ready: Boolean(request) };
}
