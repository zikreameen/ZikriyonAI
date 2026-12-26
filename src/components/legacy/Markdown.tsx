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

/**
 * Smart fallback: agar model ne HTML, CSS aur JS alag-alag blocks me diya hai,
 * to unhe ek hi HTML file me merge kar dete hain — taaki Preview poora website dikhaye.
 */
function mergeWebBlocks(md: string): string {
  const re = /```([a-zA-Z0-9+#-]*)\n([\s\S]*?)```/g;
  const blocks: { lang: string; code: string; start: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(md))) blocks.push({ lang: (m[1] || '').toLowerCase(), code: m[2], start: m.index, end: re.lastIndex });
  if (blocks.length < 2) return md;
  const htmlIdx = blocks.findIndex((b) => b.lang === 'html' || b.lang === 'htm');
  if (htmlIdx === -1) return md;
  const css = blocks.filter((b) => b.lang === 'css');
  const js = blocks.filter((b) => b.lang === 'js' || b.lang === 'javascript');
  if (css.length === 0 && js.length === 0) return md;

  let html = blocks[htmlIdx].code;
  if (css.length) {
    const style = `<style>\n${css.map((c) => c.code).join('\n')}\n</style>`;
    html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${style}\n</head>`) : `${style}\n${html}`;
  }
  if (js.length) {
    const script = `<script>\n${js.map((j) => j.code).join('\n')}\n</script>`;
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${script}\n</body>`) : `${html}\n${script}`;
  }

  const drop = new Set<number>([...css, ...js].map((b) => b.start));
  let out = '';
  let cursor = 0;
  for (const b of blocks) {
    if (drop.has(b.start)) {
      out += md.slice(cursor, b.start);
      cursor = b.end;
      continue;
    }
    if (b.start === blocks[htmlIdx].start) {
      out += md.slice(cursor, b.start) + '```html\n' + html + '\n```';
      cursor = b.end;
    }
  }
  out += md.slice(cursor);
  return out;
}

export default function Markdown({ children }: { children: string }) {
  const source = mergeWebBlocks(closeFence(children ?? ''));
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
