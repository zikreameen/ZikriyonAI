'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import ThemeToggle from './ThemeToggle';

type Me = {
  user: { id: string; email: string; name: string | null; role: 'USER' | 'ADMIN'; credits: number; referralCode: string } | null;
};

const LINKS = [
  { href: '/', label: 'Chat' },
  { href: '/billing', label: 'Billing' },
  { href: '/keys', label: 'API keys' },
  { href: '/policies', label: 'Help' },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      setMe((await res.json()) as Me);
    } catch {
      setMe({ user: null });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    function onCredits(e: Event) {
      const detail = (e as CustomEvent<{ balance: number }>).detail;
      if (typeof detail?.balance !== 'number') return;
      setMe((prev) => (prev?.user ? { user: { ...prev.user, credits: detail.balance } } : prev));
    }
    window.addEventListener('zik:credits', onCredits);
    return () => window.removeEventListener('zik:credits', onCredits);
  }, []);

  async function logout() {
    setBusy(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setMe({ user: null });
      router.push('/');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const user = me?.user ?? null;

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand" aria-label="ZikriyonAI home">
          <Image src="/zikriyon.png" alt="ZikriyonAI" width={32} height={32} priority />
          <span>
            <b>Zikriyon AI</b>
            <small>by ZEAIPC</small>
          </span>
        </Link>

        <nav className="nav grow" style={{ overflowX: 'auto' }}>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={pathname === l.href ? 'active' : ''}>
              {l.label}
            </Link>
          ))}
          {user?.role === 'ADMIN' && (
            <Link href="/admin" className={pathname === '/admin' ? 'active' : ''}>
              Admin
            </Link>
          )}
        </nav>

        <div className="row" style={{ gap: 8 }}>
          {user && (
            <Link href="/billing" className="badge badge-brand" title="ZIK Credit balance">
              {user.credits.toLocaleString('en-IN')} credits
            </Link>
          )}
          <ThemeToggle />
          {user ? (
            <div className="row" style={{ gap: 6 }}>
              <span className="tiny truncate" style={{ maxWidth: 130 }} title={user.email}>
                {user.name || user.email}
              </span>
              <button className="btn btn-ghost btn-sm" onClick={logout} disabled={busy}>
                {busy ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          ) : (
            <div className="row" style={{ gap: 6 }}>
              <Link href="/login" className="btn btn-ghost btn-sm">
                Log in
              </Link>
              <Link href="/signup" className="btn btn-primary btn-sm">
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
