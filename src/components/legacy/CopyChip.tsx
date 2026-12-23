'use client';

import { useEffect, useRef, useState } from 'react';

type Props = {
  text: string;
  label?: string;
  copiedLabel?: string;
  icon?: string;
  compact?: boolean;
  className?: string;
  title?: string;
};

/**
 * Custom copy control — gradient pill, apna "Copied" state.
 * Browser ka default clipboard toast/behaviour use nahi hota.
 */
export default function CopyChip({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  icon = 'content_copy',
  compact = false,
  className = '',
  title,
}: Props) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function copy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // fallback for older browsers / insecure contexts
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setDone(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1600);
    } catch {
      setDone(false);
    }
  }

  return (
    <button
      type="button"
      className={`copy-chip ${done ? 'is-done' : ''} ${compact ? 'is-compact' : ''} ${className}`}
      onClick={() => void copy()}
      title={title ?? label}
      aria-label={title ?? label}
    >
      <span className="material-symbols-rounded">{done ? 'check' : icon}</span>
      <span className="copy-chip-label">{done ? copiedLabel : label}</span>
    </button>
  );
}
