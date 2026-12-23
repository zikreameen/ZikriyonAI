'use client';

import { useEffect, useState } from 'react';
import type { ToastKind } from '@/lib/ui';

type Item = { id: number; message: string; type: ToastKind; leaving?: boolean };

const ICONS: Record<ToastKind, string> = {
  success: 'check_circle',
  error: 'error',
  warning: 'warning',
  info: 'info',
};

export default function Toasts() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    let n = 0;
    function onToast(e: Event) {
      const { message, type } = (e as CustomEvent<{ message: string; type: ToastKind }>).detail;
      const id = ++n;
      setItems((prev) => [...prev, { id, message, type }]);
      setTimeout(() => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, leaving: true } : i))), 3000);
      setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), 3420);
    }
    window.addEventListener('zik:toast', onToast);
    return () => window.removeEventListener('zik:toast', onToast);
  }, []);

  return (
    <div id="toasts">
      {items.map((i) => (
        <div key={i.id} className={`toast ${i.type} ${i.leaving ? '' : 'show'}`}>
          <span className="material-symbols-rounded">{ICONS[i.type]}</span>
          <span>{i.message}</span>
        </div>
      ))}
    </div>
  );
}
