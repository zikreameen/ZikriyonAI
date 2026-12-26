'use client';

import { Children, isValidElement, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import CopyChip from './CopyChip';
import CodePreview from './CodePreview';
import PythonRunner from './PythonRunner';

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** Same markup the original renderMarkdown() produced, so .code-block CSS applies unchanged. */
function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const l = (lang || '').toLowerCase();
  const canPreview = l === 'html' || l === 'htm' || l === 'svg';
  const canRunPython = l === 'python' || l === 'py';
  const [preview, setPreview] = useState(false);
  const [runSignal, setRunSignal] = useState(0);

  return (
    <>
      <div className="code-block">
        <div className="code-header">
          <span className="code-language">{lang || 'code'}</span>
          <div className="code-actions">
            {canPreview && (
              <button className="code-btn" onClick={() => setPreview(true)} title="Live preview (sandboxed)">
                <span className="material-symbols-rounded">play_circle</span>Preview
              </button>
            )}
            {canRunPython && (
              <button className="code-btn" onClick={() => setRunSignal((n) => n + 1)} title="Run Python in browser">
                <span className="material-symbols-rounded">play_arrow</span>Run Python
              </button>
            )}
            <CopyChip text={code} label="Copy" copiedLabel="Copied" compact />
          </div>
        </div>
        <pre className="code-content">{code}</pre>
        {canRunPython && <PythonRunner code={code} runSignal={runSignal} />}
      </div>
      {preview && <CodePreview code={code} lang={l} onClose={() => setPreview(false)} />}
    </>
  );
}


/** Stream ke beech khuli ``` fence (adhoora code block) — band karke render karo, warna markdown toot jata hai. */
function closeFence(text: string): string {
  const fences = (text.match(/```/g) || []).length;
  return fences % 2 === 1 ? `${text}\n\`\`\`` : text;
}

export default function Markdown({ children }: { children: string }) {
  const source = closeFence(children ?? '');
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
      {source}
    </ReactMarkdown>
  );
}
