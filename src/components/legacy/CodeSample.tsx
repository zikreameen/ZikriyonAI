'use client';

import CopyChip from './CopyChip';

/** Same .code-block markup the chat uses, so long multi-line samples keep their formatting. */
export default function CodeSample({ code, lang }: { code: string; lang: string }) {
  return (
    <div className="code-block">
      <div className="code-header">
        <span className="code-language">{lang}</span>
        <div className="code-actions">
          <CopyChip text={code} label="Copy" copiedLabel="Copied" compact />
        </div>
      </div>
      <pre className="code-content">{code}</pre>
    </div>
  );
}
