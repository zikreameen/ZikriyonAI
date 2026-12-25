'use client';

import { useMemo, useState } from 'react';

type Props = { code: string; lang: string; onClose: () => void };

/**
 * HTML / SVG live preview — strictly sandboxed iframe (allow-scripts only, no
 * allow-same-origin) so AI/user scripts can never touch cookies or the session.
 * Runs entirely in the browser: zero server cost.
 */
export default function CodePreview({ code, lang, onClose }: Props) {
  const [nonce, setNonce] = useState(0);
  const [width, setWidth] = useState<'desktop' | 'mobile'>('desktop');

  const srcDoc = useMemo(() => {
    if (lang === 'svg') {
      return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;display:grid;place-items:center;background:#fff}svg{max-width:100%;max-height:100%}</style></head><body>${code}</body></html>`;
    }
    return code;
  }, [code, lang]);

  return (
    <div className="modal active code-preview-modal" role="dialog" aria-label="Code preview">
      <div className="modal-card code-preview-card">
        <div className="modal-head">
          <h2>
            <span className="material-symbols-rounded" style={{ fontSize: 18, verticalAlign: '-4px', marginRight: 6 }}>
              preview
            </span>
            Live preview · {lang.toUpperCase()}
          </h2>
          <button className="modal-close" onClick={onClose} aria-label="Close preview">
            <span className="material-symbols-rounded">close</span>
          </button>
        </div>
        <div className="modal-body code-preview-body">
          <div className="code-preview-toolbar">
            <button className="btn btn-ghost btn-sm" onClick={() => setNonce((n) => n + 1)}>
              <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                refresh
              </span>{' '}
              Refresh
            </button>
            <div className="code-preview-toggle">
              <button
                className={`btn btn-sm ${width === 'desktop' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setWidth('desktop')}
                title="Desktop width"
              >
                <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                  desktop_windows
                </span>{' '}
                Desktop
              </button>
              <button
                className={`btn btn-sm ${width === 'mobile' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setWidth('mobile')}
                title="Mobile width"
              >
                <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                  smartphone
                </span>{' '}
                Mobile
              </button>
            </div>
          </div>

          <div className="code-preview-frame-wrap">
            <iframe
              key={nonce}
              className={`code-preview-frame ${width}`}
              sandbox="allow-scripts"
              srcDoc={srcDoc}
              title="Sandboxed preview"
            />
          </div>

          <p className="tiny" style={{ margin: 0 }}>
            Sandboxed preview — scripts chalte hain, par aapke account/cookies tak access nahi hai.
          </p>
        </div>
      </div>
    </div>
  );
}
