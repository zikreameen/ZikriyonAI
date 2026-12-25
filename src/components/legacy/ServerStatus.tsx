'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Status = 'online' | 'sleeping' | 'checking';

/**
 * Header me compact status badge — green dot: Online, amber: Sleeping.
 * Har 60s poll karta hai, aur tab hidden ho to polling rok deta hai.
 */
export default function ServerStatus() {
  const [status, setStatus] = useState<Status>('checking');
  const [latency, setLatency] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const check = useCallback(async () => {
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      const d = (await res.json()) as { status: 'online' | 'sleeping'; latencyMs: number | null };
      setStatus(d.status);
      setLatency(d.latencyMs);
    } catch {
      setStatus('sleeping');
      setLatency(null);
    }
  }, []);

  useEffect(() => {
    const start = () => {
      void check();
      if (timer.current) clearInterval(timer.current);
      timer.current = setInterval(() => void check(), 60_000);
    };
    const stop = () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [check]);

  const online = status === 'online';
  const title = online
    ? `AI server online${latency !== null ? ` · ${latency} ms` : ''}`
    : 'AI server is currently paused to save resources — please try again shortly.';

  return (
    <button
      type="button"
      className={`zik-status ${online ? 'is-online' : status === 'sleeping' ? 'is-sleeping' : ''}`}
      title={title}
      aria-label={title}
      onClick={() => void check()}
    >
      <span className="zik-status-dot" />
      <span className="zik-status-label">{online ? 'Online' : status === 'sleeping' ? 'Sleeping' : '…'}</span>
    </button>
  );
}
