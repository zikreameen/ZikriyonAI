'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast, type PanelName } from '@/lib/ui';
import { signInWithGoogle, startPresence } from '@/lib/firebase';

type Me = {
  user: { id: string; email: string; name: string | null; role: string; credits: number; referralCode: string; createdAt: string } | null;
  customInstructions?: string | null;
  model: string;
};

type Model = { id: string };

const THEMES: { id: string; label: string; swatch: string }[] = [
  { id: 'light', label: 'Light', swatch: 'linear-gradient(135deg,#E3FDFF,#E9E4FF)' },
  { id: 'dark', label: 'Dark', swatch: 'linear-gradient(135deg,#0b1020,#141034)' },
  { id: 'blue', label: 'Blue', swatch: 'linear-gradient(135deg,#0015FF,#000B66)' },
];

export default function Modals({ model, onModel }: { model: string; onModel: (m: string) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState<PanelName | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [models, setModels] = useState<Model[]>([]);
  const [theme, setTheme] = useState('light');
  const [accent1, setAccent1] = useState('#080BFF');
  const [accent2, setAccent2] = useState('#026692');
  const [chatCount, setChatCount] = useState<number | null>(null);
  const [instructions, setInstructions] = useState('');
  const [instructionsBusy, setInstructionsBusy] = useState(false);

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });

  const loadMe = useCallback(async () => {
    const r = await fetch('/api/auth/me', { cache: 'no-store' });
    const d = (await r.json()) as Me;
    setMe(d);
    return d;
  }, []);

  useEffect(() => {
    function onOpen(e: Event) {
      const name = (e as CustomEvent<PanelName>).detail;
      setOpen(name);
      if (name === 'profile' || name === 'auth') {
        void loadMe();
        fetch('/api/conversations', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : { conversations: [] }))
          .then((d: { conversations: unknown[] }) => setChatCount(d.conversations.length))
          .catch(() => setChatCount(null));
      }
      if (name === 'settings') {
        void loadMe().then((d) => setInstructions(d.customInstructions ?? ''));
      }
      if (name === 'model' && models.length === 0) {
        fetch('/api/models', { cache: 'no-store' })
          .then((r) => r.json())
          .then((d: { models: Model[] }) => setModels(d.models))
          .catch(() => setModels([{ id: model }]));
      }
    }
    window.addEventListener('zik:open', onOpen);

    const stored = (localStorage.getItem('zik-theme') as string) || 'light';
    setTheme(stored);
    document.body.setAttribute('data-theme', stored);
    const a1 = localStorage.getItem('zik-accent1');
    const a2 = localStorage.getItem('zik-accent2');
    if (a1) {
      setAccent1(a1);
      document.documentElement.style.setProperty('--primary', a1);
    }
    if (a2) {
      setAccent2(a2);
      document.documentElement.style.setProperty('--primary-2', a2);
    }
    return () => window.removeEventListener('zik:open', onOpen);
  }, [loadMe, model, models.length]);

  function applyTheme(id: string) {
    setTheme(id);
    document.body.setAttribute('data-theme', id);
    localStorage.setItem('zik-theme', id);
  }

  function applyAccents(a1: string, a2: string) {
    setAccent1(a1);
    setAccent2(a2);
    document.documentElement.style.setProperty('--primary', a1);
    document.documentElement.style.setProperty('--primary-2', a2);
    localStorage.setItem('zik-accent1', a1);
    localStorage.setItem('zik-accent2', a2);
  }

  async function saveInstructions() {
    setInstructionsBusy(true);
    try {
      const r = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customInstructions: instructions.trim() || null }),
      });
      const d = (await r.json()) as { error?: string };
      if (!r.ok) {
        toast(d.error ?? 'Save nahi hua', 'error');
        return;
      }
      toast('Custom instructions save ho gayi', 'success');
    } finally {
      setInstructionsBusy(false);
    }
  }

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await fetch(`/api/auth/${authMode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          authMode === 'signup'
            ? { name: form.name, email: form.email, password: form.password }
            : { email: form.email, password: form.password },
        ),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAuthError(d.error ?? `Request failed (${res.status})`);
        return;
      }
      toast(authMode === 'signup' ? 'Account created — welcome!' : 'Signed in', 'success');
      setOpen(null);
      setForm({ name: '', email: '', password: '' });
      await loadMe();
      window.dispatchEvent(new CustomEvent('zik:credits', { detail: { balance: 0 } }));
      location.reload();
    } finally {
      setAuthBusy(false);
    }
  }

  async function google() {
    setGoogleBusy(true);
    setAuthError('');
    try {
      const r = await signInWithGoogle();
      if (!r.ok || !r.user) {
        setAuthError(r.error ?? 'Google sign-in failed.');
        return;
      }
      void startPresence(r.user);
      toast('Signed in with Google', 'success');
      setOpen(null);
      location.reload();
    } finally {
      setGoogleBusy(false);
    }
  }

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' });
    toast('Signed out', 'info');
    location.href = '/';
  }

  const user = me?.user ?? null;
  const close = () => setOpen(null);

  return (
    <>
      {/* ============ MODEL SELECTOR ============ */}
      <div className={`modal ${open === 'model' ? 'active' : ''}`} id="model-selector-modal">
        <div className="modal-card">
          <div className="modal-head">
            <h2>Choose AI Model</h2>
            <button className="modal-close" onClick={close}>
              <span className="material-symbols-rounded">close</span>
            </button>
          </div>
          <div className="modal-body">
            <div className="model-list">
              {(models.length ? models : [{ id: model }]).map((m) => (
                <div
                  key={m.id}
                  className={`model-item ${m.id === model ? 'active' : ''}`}
                  data-model={m.id}
                  onClick={() => {
                    onModel(m.id);
                    close();
                    toast(`Model: ${m.id}`, 'success');
                  }}
                >
                  <div className="model-icon">
                    <img src="/zikriyon.png" className="zikriyon-logo" alt="" />
                  </div>
                  <div className="model-meta">
                    <b>{m.id}</b>
                    <small>Served live from your Zikriyon AI gateway</small>
                  </div>
                  <span className="material-symbols-rounded model-check">check_circle</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ============ SETTINGS ============ */}
      <div className={`modal ${open === 'settings' ? 'active' : ''}`} id="settings-modal">
        <div className="modal-card">
          <div className="modal-head">
            <h2>Settings</h2>
            <button className="modal-close" onClick={close}>
              <span className="material-symbols-rounded">close</span>
            </button>
          </div>
          <div className="modal-body">
            <div className="sec">
              <div className="sec-title">
                <span className="material-symbols-rounded">palette</span> Appearance
              </div>
              <div className="theme-grid">
                {THEMES.map((t) => (
                  <div
                    key={t.id}
                    className={`theme-card ${theme === t.id ? 'active' : ''}`}
                    data-theme={t.id}
                    onClick={() => applyTheme(t.id)}
                  >
                    <div className="theme-swatch" style={{ background: t.swatch }} />
                    <span>{t.label}</span>
                  </div>
                ))}
              </div>
              <div className="color-row">
                <label className="color-field">
                  <input type="color" id="color1" value={accent1} onChange={(e) => applyAccents(e.target.value, accent2)} />
                  <small>Accent 1</small>
                </label>
                <label className="color-field">
                  <input type="color" id="color2" value={accent2} onChange={(e) => applyAccents(accent1, e.target.value)} />
                  <small>Accent 2</small>
                </label>
              </div>
              <div
                className="grad-preview"
                id="gradient-preview"
                style={{ background: `linear-gradient(135deg,${accent1},${accent2})` }}
              />
            </div>

            <div className="sec">
              <div className="sec-title">
                <span className="material-symbols-rounded">apps</span> Features
              </div>
              {[
                { icon: 'account_balance_wallet', label: 'Wallet & Credits', href: '/billing' },
                { icon: 'workspace_premium', label: 'Plans & packs', href: '/billing' },
                { icon: 'key', label: 'API Keys', href: '/keys' },
                { icon: 'help', label: 'Help & Policies', href: '/policies' },
                ...(user?.role === 'ADMIN' ? [{ icon: 'admin_panel_settings', label: 'Owner Panel', href: '/admin' }] : []),
              ].map((f) => (
                <button
                  key={f.label}
                  type="button"
                  className="row"
                  style={{ background: 'none', border: 'none', width: '100%', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}
                  onClick={() => {
                    close();
                    router.push(f.href);
                  }}
                >
                  <span className="k" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                      {f.icon}
                    </span>
                    {f.label}
                  </span>
                  <span className="material-symbols-rounded" style={{ fontSize: 18, color: 'var(--text-3)' }}>
                    chevron_right
                  </span>
                </button>
              ))}
            </div>

            <div className="sec">
              <div className="sec-title">
                <span className="material-symbols-rounded">tune</span> Preferences
              </div>
              <div style={{ marginTop: 10 }}>
                <div className="sec-title" style={{ marginBottom: 6 }}>
                  <span className="material-symbols-rounded">edit_note</span> Custom instructions
                </div>
                <textarea
                  className="input"
                  rows={3}
                  placeholder="e.g. Hamesha Hindi me jawab do, short aur point-wise."
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  maxLength={1500}
                  style={{ width: '100%', resize: 'vertical', minHeight: 70 }}
                />
                <button className="btn btn-primary btn-sm" style={{ marginTop: 6 }} onClick={() => void saveInstructions()} disabled={instructionsBusy}>
                  {instructionsBusy ? 'Saving…' : 'Save instructions'}
                </button>
              </div>
              <div className="row">
                <span className="k">Send with Enter</span>
                <button className="btn btn-ghost" style={{ padding: '8px 14px', fontSize: '.78rem' }} onClick={() => toast('Enter always sends', 'info')}>
                  On
                </button>
              </div>
              <div className="row">
                <span className="k">Account</span>
                <button
                  className="btn btn-ghost"
                  style={{ padding: '8px 14px', fontSize: '.78rem' }}
                  onClick={() => {
                    close();
                    setOpen('auth');
                  }}
                >
                  {user ? 'Switch account' : 'Sign in'}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={close}>
                Cancel
              </button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => { close(); toast('Settings applied', 'success'); }}>
                <span className="material-symbols-rounded">check</span> Apply
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ============ PROFILE ============ */}
      <div className={`modal ${open === 'profile' ? 'active' : ''}`} id="profile-modal">
        <div className="modal-card">
          <div className="modal-head">
            <h2>Profile</h2>
            <button className="modal-close" onClick={close}>
              <span className="material-symbols-rounded">close</span>
            </button>
          </div>
          <div className="modal-body">
            <div className="profile-hero">
              <div className="profile-avatar" id="profile-avatar">
                <span className="material-symbols-rounded" style={{ fontSize: 36 }}>
                  person
                </span>
              </div>
              <h3 id="profile-name">{user?.name || user?.email.split('@')[0] || 'Guest User'}</h3>
              <p id="profile-email">{user?.email || 'Not signed in'}</p>
              <div className="uid-chip" id="profile-uid">
                {user?.referralCode || 'guest'}
              </div>
            </div>

            <div className="sec">
              <div className="sec-title">
                <span className="material-symbols-rounded">database</span> Usage
              </div>
              <div className="row">
                <span className="k">ZIK Credits</span>
                <span className="v">{(user?.credits ?? 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="row">
                <span className="k">Total chats</span>
                <span className="v">{chatCount ?? '—'}</span>
              </div>
              <div className="row">
                <span className="k">Role</span>
                <span className="v">{user?.role ?? '—'}</span>
              </div>
              <div className="row">
                <span className="k">Member since</span>
                <span className="v">{user ? new Date(user.createdAt).toLocaleDateString('en-IN') : '—'}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <a className="btn btn-ghost" style={{ flex: 1, textDecoration: 'none' }} href="/billing">
                <span className="material-symbols-rounded">account_balance_wallet</span> Wallet
              </a>
              {user ? (
                <button className="btn btn-primary" style={{ flex: 1 }} onClick={signOut}>
                  <span className="material-symbols-rounded">logout</span> Sign Out
                </button>
              ) : (
                <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setOpen('auth')}>
                  <span className="material-symbols-rounded">login</span> Sign In
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ============ AUTH ============ */}
      <div className={`modal ${open === 'auth' ? 'active' : ''}`} id="auth-modal">
        <div className="modal-card">
          <div className="modal-head">
            <h2 id="auth-title">{authMode === 'signup' ? 'Sign Up' : 'Sign In'}</h2>
            <button className="modal-close" onClick={close}>
              <span className="material-symbols-rounded">close</span>
            </button>
          </div>
          <div className="modal-body">
            <div className="auth-hero">
              <img src="/zikriyon.png" className="zikriyon-logo" alt="Zikriyon" />
              <h2 id="auth-heading">{authMode === 'signup' ? 'Create your account' : 'Welcome back'}</h2>
              <p id="auth-sub">
                {authMode === 'signup'
                  ? 'Chat history, ZIK Credits, UPI billing and private API keys.'
                  : 'Sign in to continue to Zikriyon AI'}
              </p>
            </div>

            <div className="auth-error" id="auth-error" style={{ display: authError ? 'block' : 'none' }}>
              {authError}
            </div>

            <form id="auth-form" style={{ display: 'flex', flexDirection: 'column', gap: 11 }} onSubmit={submitAuth}>
              <div id="name-field" style={{ display: authMode === 'signup' ? 'block' : 'none' }}>
                <input
                  type="text"
                  className="input"
                  id="auth-name"
                  placeholder="Full name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <input
                type="email"
                className="input"
                id="auth-email"
                placeholder="Email address"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <input
                type="password"
                className="input"
                id="auth-password"
                placeholder="Password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <button type="submit" className="btn btn-primary btn-block" id="auth-submit" disabled={authBusy}>
                <span className="material-symbols-rounded">login</span> {authBusy ? 'Please wait…' : authMode === 'signup' ? 'Create account' : 'Sign In'}
              </button>
            </form>

            <div className="divider">OR</div>

            <button type="button" className="btn btn-ghost btn-block" id="auth-google" onClick={google} disabled={googleBusy}>
              <span className="material-symbols-rounded">account_circle</span> {googleBusy ? 'Opening Google…' : 'Continue with Google'}
            </button>

            <div className="auth-switch">
              <span id="auth-switch-text">{authMode === 'signup' ? 'Already have an account?' : "Don't have an account?"}</span>
              <button
                type="button"
                id="auth-switch-btn"
                onClick={() => {
                  setAuthMode(authMode === 'signup' ? 'login' : 'signup');
                  setAuthError('');
                }}
              >
                {authMode === 'signup' ? 'Sign in' : 'Sign up'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
