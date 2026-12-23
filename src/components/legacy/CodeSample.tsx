'use client';

import { copyText, toast } from '@/lib/ui';

/** Same .code-block markup the chat uses, so long multi-line samples keep their formatting. */
export default function CodeSample({ code, lang }: { code: string; lang: string }) {
  return (
    <div className="code-block">
      <div className="code-header">
        <span className="code-language">{lang}</span>
        <div className="code-actions">
          <button
            className="code-btn"
            onClick={() => copyText(code).then(() => toast('Copied', 'success')).catch(() => toast('Copy failed', 'error'))}
          >
            <span className="material-symbols-rounded">content_copy</span>Copy
          </button>
        </div>
      </div>
      <pre className="code-content">{code}</pre>
    </div>
  );
}
