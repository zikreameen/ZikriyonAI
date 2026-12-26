'use client';

export type ExportMsg = { role: string; content: string; createdAt?: string };

/** Chat ko Markdown / JSON / plain text me badalta hai. */
export function chatToMarkdown(title: string, messages: ExportMsg[]): string {
  const lines: string[] = [`# ${title}`, ''];
  for (const m of messages) {
    if (m.role === 'user') lines.push('**You:**', '', m.content, '');
    else if (m.role === 'assistant') lines.push('**ZikriyonAI:**', '', m.content, '');
  }
  return lines.join('\n');
}

export function chatToText(title: string, messages: ExportMsg[]): string {
  const lines: string[] = [title, '='.repeat(title.length), ''];
  for (const m of messages) {
    if (m.role === 'user') lines.push('You:', m.content, '');
    else if (m.role === 'assistant') lines.push('ZikriyonAI:', m.content, '');
  }
  return lines.join('\n');
}

export function chatToJson(title: string, messages: ExportMsg[]): string {
  return JSON.stringify(
    { title, exportedAt: new Date().toISOString(), messages: messages.map((m) => ({ role: m.role, content: m.content })) },
    null,
    2,
  );
}

export function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Print / Save as PDF — browser ka print dialog. */
export function printChat(title: string, messages: ExportMsg[]) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:30px auto;padding:0 16px;line-height:1.6;color:#111}
h1{font-size:1.3rem} .u{background:#eef;padding:8px 12px;border-radius:8px;white-space:pre-wrap;margin:10px 0}
.a{white-space:pre-wrap;margin:10px 0 18px} pre{background:#f4f4f4;padding:10px;border-radius:6px;white-space:pre-wrap}</style></head><body>
<h1>${escapeHtml(title)}</h1>${messages
    .map((m) =>
      m.role === 'user'
        ? `<div class="u">${escapeHtml(m.content)}</div>`
        : `<div class="a">${escapeHtml(m.content).replace(/```[\s\S]*?```/g, (x) => `<pre>${escapeHtml(x)}</pre>`)}</div>`,
    )
    .join('')}</body></html>`;
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(html);
  w.document.close();
  setTimeout(() => w.print(), 300);
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
