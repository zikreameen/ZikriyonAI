/**
 * Design tokens copied 1:1 from the web app's legacy.css (public/index.html <style>),
 * so the native screens use the same colours, radii and shadows as the site.
 */
export type ThemeName = 'light' | 'dark' | 'blue';

export type Theme = {
  name: ThemeName;
  grad1: string;
  grad2: string;
  grad3: string;
  primary: string;
  primary2: string;
  primarySoft: string;
  accent: string;
  text: string;
  text2: string;
  text3: string;
  surface: string;
  surfaceSolid: string;
  surface2: string;
  border: string;
  borderStrong: string;
  ok: string;
  warn: string;
  err: string;
  bubbleUser: [string, string, string];
  codeBg: string;
};

export const themes: Record<ThemeName, Theme> = {
  light: {
    name: 'light',
    grad1: '#E3FDFF',
    grad2: '#E9E4FF',
    grad3: '#FFE9F7',
    primary: '#080BFF',
    primary2: '#026692',
    primarySoft: 'rgba(8,11,255,0.10)',
    accent: '#00C2FF',
    text: '#0f172a',
    text2: '#475569',
    text3: '#94a3b8',
    surface: 'rgba(255,255,255,0.72)',
    surfaceSolid: '#ffffff',
    surface2: 'rgba(255,255,255,0.45)',
    border: 'rgba(15,23,42,0.08)',
    borderStrong: 'rgba(15,23,42,0.16)',
    ok: '#10b981',
    warn: '#f59e0b',
    err: '#ef4444',
    bubbleUser: ['#080BFF', '#4F46E5', '#000000'],
    codeBg: '#0d1117',
  },
  dark: {
    name: 'dark',
    grad1: '#0b1020',
    grad2: '#141034',
    grad3: '#1a1030',
    primary: '#7C7CFF',
    primary2: '#4F46E5',
    primarySoft: 'rgba(124,124,255,0.14)',
    accent: '#22d3ee',
    text: '#e6ebf5',
    text2: '#a3b0c7',
    text3: '#6b7a94',
    surface: 'rgba(26,32,52,0.75)',
    surfaceSolid: '#161b2e',
    surface2: 'rgba(40,48,72,0.5)',
    border: 'rgba(255,255,255,0.09)',
    borderStrong: 'rgba(255,255,255,0.16)',
    ok: '#10b981',
    warn: '#f59e0b',
    err: '#ef4444',
    bubbleUser: ['#6366f1', '#8b5cf6', '#1e1b4b'],
    codeBg: '#0d1117',
  },
  blue: {
    name: 'blue',
    grad1: '#0015FF',
    grad2: '#000B66',
    grad3: '#001033',
    primary: '#5EEAFF',
    primary2: '#00B3FF',
    primarySoft: 'rgba(94,234,255,0.16)',
    accent: '#5EEAFF',
    text: '#ffffff',
    text2: '#c3d0ff',
    text3: '#8294d0',
    surface: 'rgba(0,20,80,0.55)',
    surfaceSolid: '#001238',
    surface2: 'rgba(0,30,110,0.45)',
    border: 'rgba(255,255,255,0.14)',
    borderStrong: 'rgba(255,255,255,0.24)',
    ok: '#34d399',
    warn: '#fbbf24',
    err: '#f87171',
    bubbleUser: ['#00B3FF', '#5EEAFF', '#0015FF'],
    codeBg: '#020a1f',
  },
};

export const radius = { sm: 9, md: 12, lg: 16, xl: 20, pill: 99 };
export const font = {
  regular: '400' as const,
  medium: '600' as const,
  bold: '700' as const,
  black: '800' as const,
};
