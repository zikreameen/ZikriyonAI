'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from '@/lib/ui';
import { signInWithGoogle, startPresence } from '@/lib/firebase';

export default function AuthPageForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [referral, setReferral] = useState(params.get('ref')?.toUpperCase() ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  async function google() {
    setGoogleBusy(true);
    setError('');
    try {
      const r = await signInWithGoogle();
      if (!r.ok || !r.user) {
        setError(r.error ?? 'Google sign-in failed.');
        return;
      }
      void startPresence(r.user);
      toast('Signed in with Google', 'success');
      window.dispatchEvent(new CustomEvent('zik:refresh-conversations'));
      router.push('/');
      router.refresh();
    } finally {
      setGoogleBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'signup'
            ? { name: form.name, email: form.email, password: form.password, referral: referral || undefined }
            : { email: form.email, password: form.password },
        ),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(d.error ?? `Request failed (${res.status})`);
        return;
      }
      toast(mode === 'signup' ? 'Account created' : 'Signed in', 'success');
      window.dispatchEvent(new CustomEvent('zik:refresh-conversations'));
      router.push('/');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container" id="container">
      <div className="modal-card" style={{ margin: '24px auto 0' }}>
        <div className="modal-head">
          <h2>{mode === 'signup' ? 'Sign Up' : 'Sign In'}</h2>
          <Link className="modal-close" href="/" aria-label="Close">
            <span className="material-symbols-rounded">close</span>
          </Link>
        </div>
        <div className="modal-body">
          <div className="auth-hero">
            <img src="/zikriyon.png" className="zikriyon-logo" alt="Zikriyon" />
            <h2>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h2>
            <p>{mode === 'signup' ? 'Chat history, ZIK Credits, UPI billing and private API keys.' : 'Sign in to continue to Zikriyon AI'}</p>
          </div>

          {error && <div className="auth-error" style={{ display: 'block' }}>{error}</div>}

          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {mode === 'signup' && (
              <input className="input" placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            )}
            <input className="input" type="email" placeholder="Email address" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input
              className="input"
              type="password"
              placeholder="Password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            {mode === 'signup' ? (
              <input
                className="input"
                placeholder="Referral code (optional)"
                value={referral}
                onChange={(e) => setReferral(e.target.value.toUpperCase())}
              />
            ) : null}
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              <span className="material-symbols-rounded">login</span> {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign In'}
            </button>
          </form>

          <div className="divider">OR</div>

          <button type="button" className="btn btn-ghost btn-block" onClick={google} disabled={googleBusy}>
            <span className="material-symbols-rounded">account_circle</span> {googleBusy ? 'Opening Google…' : 'Continue with Google'}
          </button>

          <div className="auth-switch">
            <span>{mode === 'signup' ? 'Already have an account?' : "Don't have an account?"}</span>
            <Link href={mode === 'signup' ? '/login' : '/signup'}>{mode === 'signup' ? 'Sign in' : 'Sign up'}</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
