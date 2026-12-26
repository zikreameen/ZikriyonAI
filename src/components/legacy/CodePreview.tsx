'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

type Props = { code: string; lang: string; onClose: () => void };

/**
 * HTML / SVG live preview — full-screen React portal on document.body (pehle message
 * bubble ke andar render hota tha aur header/composer se clip ho jaata tha).
 * iframe strictly sandboxed hai: sandbox="allow-scripts" only — koi allow-same-origin nahi.
 * Sab kuch browser me chalta hai: zero server cost.
 */
export default function CodePreview({ code, lang, onClose }: Props) {
  const [nonce, setNonce] = useState(0);
  const [width, setWidth] = useState<'desktop' | 'mobile'>('desktop');
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // body scroll lock + Esc se close
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const srcDoc = useMemo(() => {
    if (lang === 'svg') {
      return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;display:grid;place-items:center;background:#fff}svg{max-width:100%;max-height:100%}</style></head><body>${code}</body></html>`;
    }
    return code;
  }, [code, lang]);

  function openInBrowser() {
    const blob = new Blob([srcDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    // tab ko load hone ka time do, phir URL revoke
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  function download() {
    const blob = new Blob([srcDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'preview.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  if (!mounted) return null;

  return createPortal(
    <div className="code-preview-overlay" role="dialog" aria-modal="true" aria-label="Live code preview">
      <div className="code-preview-top">
        <div className="code-preview-title">
          <span className="material-symbols-rounded">preview</span>
          <span>Live preview</span>
          <span className="code-preview-lang">{lang.toUpperCase()}</span>
        </div>

        <div className="code-preview-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNonce((n) => n + 1)} title="Reload preview">
            <span className="material-symbols-rounded">refresh</span>
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className={`btn btn-sm ${width === 'desktop' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setWidth('desktop')}
            title="Desktop width"
            aria-pressed={width === 'desktop'}
          >
            <span className="material-symbols-rounded">desktop_windows</span>
            <span>Desktop</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${width === 'mobile' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setWidth('mobile')}
            title="Mobile width (390px)"
            aria-pressed={width === 'mobile'}
          >
            <span className="material-symbols-rounded">smartphone</span>
            <span>Mobile</span>
          </button>

          <button type="button" className="btn btn-ghost btn-sm" onClick={openInBrowser} title="Open in a new browser tab">
            <span className="material-symbols-rounded">open_in_new</span>
            <span>Open</span>
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={download} title="Download preview.html">
            <span className="material-symbols-rounded">download</span>
            <span>Download</span>
          </button>

          <button type="button" className="btn btn-ghost btn-sm code-preview-close" onClick={onClose} aria-label="Close preview" title="Close">
            <span className="material-symbols-rounded">close</span>
            <span>Close</span>
          </button>
        </div>
      </div>

      <div className="code-preview-stage">
        <iframe
          key={nonce}
          className={`code-preview-frame ${width}`}
          sandbox="allow-scripts"
          srcDoc={srcDoc}
          title="Sandboxed preview"
        />
      </div>
    </div>,
    document.body,
  );
}
