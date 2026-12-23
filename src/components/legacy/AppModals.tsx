'use client';

import { useEffect, useState } from 'react';
import Modals from './Modals';

/**
 * Model / Settings / Profile / Auth modals ko root layout se mount karte hain, taaki
 * /keys, /billing jaise pages par bhi settings aur account khule (pehle sirf chat page par the).
 */
export default function AppModals() {
  const [model, setModel] = useState('zikriyonai-7b');

  useEffect(() => {
    let stored = '';
    try {
      stored = localStorage.getItem('zik-model') || '';
    } catch {
      stored = '';
    }
    if (stored) setModel(stored);

    fetch('/api/models', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { configured?: string }) => {
        if (!stored && d.configured) setModel(d.configured);
      })
      .catch(() => undefined);

    function onModel(e: Event) {
      const m = (e as CustomEvent<string>).detail;
      if (m) setModel(m);
    }
    window.addEventListener('zik:model', onModel);
    return () => window.removeEventListener('zik:model', onModel);
  }, []);

  function changeModel(m: string) {
    setModel(m);
    try {
      localStorage.setItem('zik-model', m);
    } catch {
      /* private mode */
    }
    window.dispatchEvent(new CustomEvent('zik:model', { detail: m }));
  }

  return <Modals model={model} onModel={changeModel} />;
}
