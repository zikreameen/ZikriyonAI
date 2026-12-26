'use client';

import { useEffect } from 'react';

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // details sirf console me — user ko sirf friendly message
    console.error('[app error]', error);
  }, [error]);

  return (
    <main className="container" id="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="zik-center" style={{ margin: '40px auto', maxWidth: 420 }}>
        <div className="zik-sheet-ico">
          <span className="material-symbols-rounded">error</span>
        </div>
        <h3>Kuch galat ho gaya</h3>
        <p>
          Page load karte waqt ek problem aa gayi. Neeche <b>Reload</b> dabao — ya page refresh karo.
        </p>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn btn-primary" onClick={() => reset()}>
            <span className="material-symbols-rounded">refresh</span> Reload
          </button>
          <button className="btn btn-ghost" onClick={() => window.location.assign('/')}>
            <span className="material-symbols-rounded">home</span> Home
          </button>
        </div>
      </div>
    </main>
  );
}
