import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { themes, type Theme, type ThemeName } from './theme';
import { authApi, type User } from './api';

type Ctx = {
  theme: Theme;
  themeName: ThemeName;
  setTheme: (t: ThemeName) => void;
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string, referral?: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const ThemeCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [themeName, setThemeName] = useState<ThemeName>('light');
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const d = await authApi.me();
      setUser(d.user);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const saved = (await AsyncStorage.getItem('zik-theme')) as ThemeName | null;
      if (saved && themes[saved]) setThemeName(saved);
      await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  const setTheme = useCallback((t: ThemeName) => {
    setThemeName(t);
    void AsyncStorage.setItem('zik-theme', t);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      theme: themes[themeName],
      themeName,
      setTheme,
      user,
      loading,
      refresh,
      signIn: async (email, password) => {
        const d = await authApi.login(email, password);
        setUser(d.user);
      },
      signUp: async (name, email, password, referral) => {
        const d = await authApi.signup(name, email, password, referral);
        setUser({ ...d.user, credits: 0 });
        await refresh();
      },
      signOut: async () => {
        await authApi.logout();
        setUser(null);
      },
    }),
    [themeName, setTheme, user, loading, refresh],
  );

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useApp(): Ctx {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
