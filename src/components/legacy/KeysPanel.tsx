'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { copyText, toast } from '@/lib/ui';
import CodeSample from './CodeSample';
import { BRAND } from '@/lib/brand';

type ApiKey = {
  id: string;
  keyId: string;
  name: string;
  prefix: string;
  rpm: number;
  dailyRequests: number;
  dailyTokens: number;
  status: string;
  createdAt: string;
};

type UsageRow = { keyId: string; name: string; prefix: string; requests: number; tokens: number; lastUsedAt: string | null };

export default function KeysPanel() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [usage, setUsage] = useState<UsageRow[]>([]);
  const [usageNote, setUsageNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [rawKey, setRawKey] = useState('');
  const [form, setForm] = useState({ name: '', rpm: 20, dailyRequests: 500, dailyTokens: 200000 });
  const model = process.env.NEXT_PUBLIC_MODEL || 'zikriyonai-7b';

  const load = useCallback(async () => {
    const me = await fetch('/api/auth/me', { cache: 'no-store' }).then((r) => r.json());
    if (!me.user) {
      setAuthed(false);
      return;
    }
    setAuthed(true);
    const r = await fetch('/api/keys', { cache: 'no-store' });
    if (r.ok) {
      const d = (await r.json()) as { keys: ApiKey[] };
      setKeys(d.keys);
      if (d.keys.length) {
        const u = await fetch('/api/keys/usage?days=7', { cache: 'no-store' });
        const ud = (await u.json()) as { usage: UsageRow[]; error?: string };
        setUsage(ud.usage ?? []);
        if (ud.error) setUsageNote(ud.error);
      }
    } else {
      toast('Could not load your keys', 'error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const d = (await res.json()) as { rawKey?: string; error?: string };
      if (!res.ok || !d.rawKey) {
        toast(d.error ?? `Key creation failed (${res.status})`, 'error');
        return;
      }
      setRawKey(d.rawKey);
      setShowCreate(false);
      setForm({ name: '', rpm: 20, dailyRequests: 500, dailyTokens: 200000 });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function revoke(k: ApiKey) {
    if (!confirm(`Revoke "${k.name}"? Apps using it stop working immediately.`)) return;
    const res = await fetch(`/api/keys/${k.id}`, { method: 'DELETE' });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast(d.error ?? 'Revoke failed', 'error');
      return;
    }
    toast('Key revoked', 'success');
    await load();
  }

  if (authed === false) {
    return (
      <main className="container" id="container">
        <div className="zik-center">
          <div className="zik-sheet-ico">
            <span className="material-symbols-rounded">key</span>
          </div>
          <h3>API keys</h3>
          <p>Sign in to create keys that call your Zikriyon AI gateway directly.</p>
        </div>
        <Link className="btn btn-primary btn-block" href="/login">
          <span className="material-symbols-rounded">login</span> Sign in
        </Link>
      </main>
    );
  }

  return (
    <main className="container" id="container">
      <div className="zik-hero">
        <small>Public API base</small>
        <div className="big" style={{ fontSize: '1.05rem', wordBreak: 'break-all' }}>
          {BRAND.apiBaseUrl}
        </div>
        <div className="zik-inline" style={{ marginTop: 6 }}>
          <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => copyText(BRAND.apiBaseUrl).then(() => toast('Base URL copied', 'success'))}>
            <span className="material-symbols-rounded">content_copy</span> Copy base URL
          </button>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <span className="material-symbols-rounded">add</span> New key
          </button>
        </div>
      </div>

      <div className="zik-info" style={{ marginTop: 12 }}>
        Model <b>{model}</b> · header <b>Authorization: Bearer sk-arc-…</b>. Keys are shown <b>once</b> when created.
      </div>

      <div className="zik-h">Your keys</div>
      <div className="zik-list">
        {keys.length === 0 ? (
          <div className="zik-empty">
            <span className="material-symbols-rounded">key_off</span>
            <p>No keys yet.</p>
          </div>
        ) : (
          keys.map((k) => (
            <div className="zik-item" key={k.id}>
              <div className="ic">
                <span className="material-symbols-rounded">key</span>
              </div>
              <div className="meta">
                <b>
                  {k.name} · {k.prefix}…
                </b>
                <small>
                  {k.status === 'revoked' ? 'Revoked' : `Created ${new Date(k.createdAt).toLocaleDateString('en-IN')}`} ·{' '}
                  {k.rpm} rpm · {k.dailyRequests.toLocaleString('en-IN')} req/day · {k.dailyTokens.toLocaleString('en-IN')} tokens/day
                </small>
              </div>
              {k.status === 'active' && (
                <button className="btn btn-danger" style={{ padding: '7px 11px', fontSize: '.72rem' }} onClick={() => void revoke(k)}>
                  Revoke
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {keys.length > 0 && (
        <>
          <div className="zik-h">Usage · last 7 days</div>
          {usageNote && <div className="zik-warn">{usageNote}</div>}
          <div className="zik-list">
            {usage.length === 0 ? (
              <div className="zik-empty">
                <span className="material-symbols-rounded">bar_chart</span>
                <p>No usage recorded for your keys in this window.</p>
              </div>
            ) : (
              usage.map((u) => (
                <div className="zik-item" key={u.keyId}>
                  <div className="ic">
                    <span className="material-symbols-rounded">insights</span>
                  </div>
                  <div className="meta">
                    <b>
                      {u.name} · {u.prefix}…
                    </b>
                    <small>
                      {u.requests.toLocaleString('en-IN')} requests · {u.tokens.toLocaleString('en-IN')} tokens
                    </small>
                  </div>
                  <span className="amt">{u.lastUsedAt ? new Date(u.lastUsedAt).toLocaleDateString('en-IN') : '—'}</span>
                </div>
              ))
            )}
          </div>
        </>
      )}

      <div className="zik-h">How to call it</div>
      <CodeSample
        lang="cURL"
        code={`curl ${BRAND.apiBaseUrl}/chat/completions \\
  -H "Authorization: Bearer sk-arc-..." \\
  -H "Content-Type: application/json" \\
  -d '{"model":"${model}","stream":true,"messages":[{"role":"user","content":"Hello"}]}'`}
      />
      <CodeSample
        lang="Python"
        code={`pip install zeaipc

from zeaipc import ZikriyonAI

client = ZikriyonAI(api_key="sk-arc-YOUR_KEY")
print(client.chat("Namaste, tum kaun ho?"))

# Streaming
for chunk in client.stream("Apna intro 2 lines mein do"):
    print(chunk, end="", flush=True)`}
      />
      <CodeSample
        lang="JavaScript"
        code={`const res = await fetch("${BRAND.apiBaseUrl}/chat/completions", {
  method: "POST",
  headers: {
    Authorization: "Bearer sk-arc-...",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "${model}",
    messages: [{ role: "user", content: "Hello" }],
  }),
});
console.log((await res.json()).choices[0].message.content);`}
      />
      <div className="zik-note">
        Other endpoints: <code>GET {BRAND.apiBaseUrl}/models</code>. Official Python SDK:{' '}
        <code>pip install zeaipc</code>. Kisi bhi HTTP client se bhi same endpoint chalega.
      </div>

      {showCreate && (
        <div className="modal active">
          <div className="modal-card">
            <div className="modal-head">
              <h2>Create API key</h2>
              <button className="modal-close" onClick={() => setShowCreate(false)}>
                <span className="material-symbols-rounded">close</span>
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={create} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div className="zik-field">
                  <label className="zik-label">Key name</label>
                  <input className="input" required minLength={2} maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="my-app" />
                </div>
                <div className="zik-grid3">
                  <div className="zik-field">
                    <label className="zik-label">Req / min</label>
                    <input className="input" type="number" min={1} max={600} value={form.rpm} onChange={(e) => setForm({ ...form, rpm: Number(e.target.value) })} />
                  </div>
                  <div className="zik-field">
                    <label className="zik-label">Req / day</label>
                    <input className="input" type="number" min={1} value={form.dailyRequests} onChange={(e) => setForm({ ...form, dailyRequests: Number(e.target.value) })} />
                  </div>
                  <div className="zik-field">
                    <label className="zik-label">Tokens / day</label>
                    <input className="input" type="number" min={1000} step={1000} value={form.dailyTokens} onChange={(e) => setForm({ ...form, dailyTokens: Number(e.target.value) })} />
                  </div>
                </div>
                <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
                  {busy ? 'Creating…' : 'Create key'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {rawKey && (
        <div className="modal active">
          <div className="modal-card">
            <div className="modal-head">
              <h2>Copy your key now</h2>
              <button className="modal-close" onClick={() => setRawKey('')}>
                <span className="material-symbols-rounded">close</span>
              </button>
            </div>
            <div className="modal-body">
              <div className="zik-ok">This is the only time the full key is shown — we store only the prefix.</div>
              <div className="zik-code">{rawKey}</div>
              <div className="zik-warn">Treat it like a password. Anyone with it can spend your gateway quota.</div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => copyText(rawKey).then(() => toast('Key copied', 'success'))}>
                  <span className="material-symbols-rounded">content_copy</span> Copy
                </button>
                <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setRawKey('')}>
                  <span className="material-symbols-rounded">check</span> Saved
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
