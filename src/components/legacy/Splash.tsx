'use client';

import { useEffect, useState } from 'react';

/**
 * Splash sirf ek baar dikhta hai (per browser session). Pehle ye root layout me tha aur
 * har page load par dobara dikh jaata tha — isliye sessionStorage flag.
 */
export default function Splash() {
  const [state, setState] = useState<'idle' | 'show' | 'hide'>('idle');

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('zik-splash') === '1';
    } catch {
      seen = false;
    }
    if (seen) {
      setState('hide');
      return;
    }
    setState('show');
    try {
      sessionStorage.setItem('zik-splash', '1');
    } catch {
      /* private mode */
    }
    const t = setTimeout(() => setState('hide'), 900);
    return () => clearTimeout(t);
  }, []);

  if (state === 'idle') return null;

  return (
    <div id="splash" className={state === 'hide' ? 'hide' : ''} aria-hidden={state === 'hide'}>
      <img src="/zikriyon.png" className="zikriyon-logo" alt="Zikriyon AI" />
      <h1>Zikriyon AI</h1>
      <p>The Element of Intelligence</p>
    </div>
  );
}
