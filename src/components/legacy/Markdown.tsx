'use client';

import { Children, isValidElement, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { copyText, toast } from '@/lib/ui';

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** Same markup the original renderMarkdown() produced, so .code-block CSS applies unchanged. */
function CodeBlock({ code, lang }: { code: string; lang: string }) {
  return (
    <div className="code-block">
      <div className="code-header">
        <span className="code-language">{lang || 'code'}</span>
        <div className="code-actions">
          <button
            className="code-btn"
            data-copy-code=""
            onClick={() => copyText(code).then(() => toast('Code copied', 'success')).catch(() => toast('Copy failed', 'error'))}
          >
            <span className="material-symbols-rounded">content_copy</span>Copy
          </button>
        </div>
      </div>
      <pre className="code-content">{code}</pre>
    </div>
  );
}

export default function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        pre({ children: kids }) {
          const first = Children.toArray(kids)[0];
          if (isValidElement<{ className?: string; children?: ReactNode }>(first)) {
            const lang = /language-([\w+#-]+)/.exec(first.props.className || '')?.[1] ?? '';
            return <CodeBlock code={textOf(first.props.children).replace(/\n$/, '')} lang={lang} />;
          }
          return <pre>{kids}</pre>;
        },
        code({ className, children: kids }) {
          if (className?.startsWith('language-')) return <>{kids}</>;
          return <code className="inline-code">{kids}</code>;
        },
        a({ href, children: kids }) {
          return (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {kids}
            </a>
          );
        },
      }}
    >
      {children}
    </ReactMarkdown>
  );
}
