'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const params = useSearchParams();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referral, setReferral] = useState(params.get('ref') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'signup' ? { name, email, password, referral } : { email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? `Request failed (${res.status})`);
        return;
      }
      router.push(mode === 'signup' ? '/?welcome=1' : '/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page" style={{ maxWidth: 460, paddingTop: 40, paddingBottom: 40 }}>
      <div className="card card-pad">
        <h1 className="h1" style={{ marginBottom: 6 }}>
          {mode === 'signup' ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
          {mode === 'signup'
            ? 'One account for chat history, ZIK Credits, UPI billing and private API keys.'
            : 'Sign in to reach your chats, wallet and API keys.'}
        </p>

        {error && (
          <div className="notice notice-err" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={submit} className="stack">
          {mode === 'signup' && (
            <div>
              <label className="label" htmlFor="name">
                Name
              </label>
              <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Arman Ansari" />
            </div>
          )}
          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              className="input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              className="input"
              type="password"
              required
              minLength={mode === 'signup' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder={mode === 'signup' ? 'At least 8 characters' : '••••••••'}
            />
          </div>
          {mode === 'signup' && (
            <div>
              <label className="label" htmlFor="referral">
                Referral code (optional)
              </label>
              <input
                id="referral"
                className="input"
                value={referral}
                onChange={(e) => setReferral(e.target.value.toUpperCase())}
                placeholder="ZEA1A2B3"
              />
            </div>
          )}
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="muted" style={{ marginTop: 16, marginBottom: 0 }}>
          {mode === 'signup' ? (
            <>
              Already have an account? <Link href="/login" style={{ color: 'var(--primary)', fontWeight: 650 }}>Sign in</Link>
            </>
          ) : (
            <>
              New to Zikriyon AI? <Link href="/signup" style={{ color: 'var(--primary)', fontWeight: 650 }}>Create an account</Link>
            </>
          )}
        </p>
      </div>
      <p className="tiny" style={{ textAlign: 'center', marginTop: 14 }}>
        By continuing you accept our <Link href="/policies#terms" style={{ textDecoration: 'underline' }}>Terms</Link> and{' '}
        <Link href="/policies#privacy" style={{ textDecoration: 'underline' }}>Privacy Policy</Link>.
      </p>
    </div>
  );
}
