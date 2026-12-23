'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { openPanel } from '@/lib/ui';

type Me = { user: { id: string; email: string; name: string | null; role: string; credits: number } | null };

export default function AppHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const [credits, setCredits] = useState<number | null>(null);
  const [user, setUser] = useState<Me['user']>(null);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: Me) => {
        setUser(d.user);
        setCredits(d.user?.credits ?? null);
      })
      .catch(() => setCredits(null));

    function onCredits(e: Event) {
      const b = (e as CustomEvent<{ balance: number }>).detail?.balance;
      if (typeof b === 'number') setCredits(b);
    }
    window.addEventListener('zik:credits', onCredits);
    return () => window.removeEventListener('zik:credits', onCredits);
    // the header lives in the root layout, so re-read the session after client-side navigation
  }, [pathname]);

  return (
    <header className="head">
      <div className="head-left">
        <button className="icon-btn" id="sidebar-toggle" aria-label="Menu" onClick={() => openPanel('drawer')}>
          <div className="half-menu-icon">
            <span />
            <span />
          </div>
        </button>
        <div className="brand" id="brand-home" onClick={() => router.push('/')}>
          <img src="/zikriyon.png" className="zikriyon-logo" alt="Zikriyon" />
          <div className="brand-text">
            <b>Zikriyon AI</b>
            <small>The Element of Intelligence</small>
          </div>
        </div>
      </div>
      <div className="head-right">
        <Link
          href="/billing"
          className={`zik-pill ${credits !== null && credits < 50 ? 'low' : ''}`}
          title="ZIK Credits — open wallet"
        >
          <span className="material-symbols-rounded">bolt</span>
          {(credits ?? 0).toLocaleString('en-IN')}
        </Link>
        <button className="icon-btn" id="notification-btn-header" aria-label="Notifications" onClick={() => openPanel('profile')}>
          <span className="material-symbols-rounded">notifications</span>
          <span className="dot" id="notif-dot" style={{ display: 'none' }} />
        </button>
        <button className="icon-btn" id="settings-btn" aria-label="Settings" onClick={() => openPanel('settings')}>
          <span className="material-symbols-rounded">tune</span>
        </button>
        <button
          className="icon-btn"
          id="user-profile-btn"
          aria-label="Profile"
          style={{ display: user ? 'grid' : 'none' }}
          onClick={() => openPanel('profile')}
        >
          <span className="material-symbols-rounded">person</span>
        </button>
        {user ? (
          <button
            className="auth-btn"
            id="auth-toggle-btn"
            onClick={() => openPanel('profile')}
            style={{ maxWidth: 108, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {user.name || user.email.split('@')[0]}
          </button>
        ) : (
          <button className="auth-btn" id="auth-toggle-btn" onClick={() => openPanel('auth')}>
            Log In
          </button>
        )}
      </div>
    </header>
  );
}
