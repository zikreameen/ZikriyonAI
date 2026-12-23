'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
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
  revokedAt: string | null;
};

type UsageRow = { keyId: string; name: string; prefix: string; status: string; requests: number; tokens: number; lastUsedAt: string | null };

export default function KeysClient() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [usage, setUsage] = useState<UsageRow[]>([]);
  const [usageNote, setUsageNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [rawKey, setRawKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState('');
  const model = process.env.NEXT_PUBLIC_MODEL || 'zikriyonai-7b';
  const [rpm, setRpm] = useState(20);
  const [dailyRequests, setDailyRequests] = useState(500);
  const [dailyTokens, setDailyTokens] = useState(200000);

  const load = useCallback(async () => {
    const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
    const me = (await meRes.json()) as { user: unknown | null };
    if (!me.user) {
      setAuthed(false);
      return;
    }
    setAuthed(true);
    const res = await fetch('/api/keys', { cache: 'no-store' });
    let hasKeys = false;
    if (res.ok) {
      const data = (await res.json()) as { keys: ApiKey[] };
      setKeys(data.keys);
      hasKeys = data.keys.length > 0;
    } else {
      const d = (await res.json()) as { error?: string };
      setError(d.error ?? 'Could not load your keys.');
    }
    if (!hasKeys) {
      setUsage([]);
      setUsageNote(null);
      return;
    }
    const u = await fetch('/api/keys/usage?days=7', { cache: 'no-store' });
    if (u.ok) {
      const d = (await u.json()) as { usage: UsageRow[]; raw?: unknown };
      setUsage(d.usage);
      setUsageNote(d.raw ? 'The gateway usage report did not list any of your key IDs in a known shape. Raw report is shown in the server log.' : null);
    } else {
      const d = (await u.json()) as { error?: string };
      setUsageNote(d.error ?? 'Usage report unavailable.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, rpm, dailyRequests, dailyTokens }),
      });
      const data = (await res.json()) as { rawKey?: string; error?: string };
      if (!res.ok || !data.rawKey) {
        setError(data.error ?? `Key creation failed (${res.status}).`);
        return;
      }
      setRawKey(data.rawKey);
      setShowCreate(false);
      setName('');
      setNotice('Key created on the gateway and saved to your account.');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function revoke(key: ApiKey) {
    if (!confirm(`Revoke “${key.name}”? Any app using it will stop working immediately.`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/keys/${key.id}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Revoke failed.');
        return;
      }
      setNotice(`Revoked “${key.name}”.`);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!rawKey) return;
    await navigator.clipboard.writeText(rawKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (authed === false) {
    return (
      <div className="page" style={{ paddingTop: 40, paddingBottom: 40, maxWidth: 560 }}>
        <div className="card card-pad">
          <h1 className="h1">Private API keys</h1>
          <p className="muted">Sign in to create keys that call your Zikriyon AI gateway directly.</p>
          <div className="row">
            <Link className="btn btn-primary" href="/login">
              Log in
            </Link>
            <Link className="btn btn-ghost" href="/signup">
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ paddingTop: 24, paddingBottom: 40 }}>
      <div className="between wrap" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="h1">API keys</h1>
          <p className="muted" style={{ marginTop: 4, marginBottom: 0 }}>
            Create keys on your EC2 gateway, use them with any OpenAI-compatible client, revoke them any time.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          + Create key
        </button>
      </div>

      {error && <div className="notice notice-err" style={{ marginBottom: 12 }}>{error}</div>}
      {notice && <div className="notice notice-ok" style={{ marginBottom: 12 }}>{notice}</div>}

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="between" style={{ marginBottom: 10 }}>
          <h2 className="h2">Your keys</h2>
          <span className="tiny">{keys.filter((k) => k.status === 'active').length} active</span>
        </div>
        {keys.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No keys yet. Create one and copy it immediately — the full key is shown once.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Key</th>
                  <th>Limits</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => (
                  <tr key={k.id}>
                    <td style={{ fontWeight: 650 }}>{k.name}</td>
                    <td className="mono tiny">{k.prefix}…</td>
                    <td className="tiny">
                      {k.rpm} rpm · {k.dailyRequests.toLocaleString('en-IN')} req/day ·{' '}
                      {k.dailyTokens.toLocaleString('en-IN')} tokens/day
                    </td>
                    <td>
                      <span className={`badge ${k.status === 'active' ? 'badge-ok' : 'badge-err'}`}>{k.status}</span>
                    </td>
                    <td className="tiny">{new Date(k.createdAt).toLocaleDateString('en-IN')}</td>
                    <td>
                      {k.status === 'active' && (
                        <button className="btn btn-danger btn-sm" onClick={() => void revoke(k)} disabled={busy}>
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <h2 className="h2" style={{ marginBottom: 4 }}>
          Usage · last 7 days
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Read live from <span className="mono tiny">GET /admin/usage?days=7</span> on your gateway, matched to your key IDs.
        </p>
        {usageNote && <div className="notice notice-warn" style={{ marginBottom: 10 }}>{usageNote}</div>}
        {usage.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No usage recorded for your keys in this window.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Key</th>
                  <th>Requests</th>
                  <th>Tokens</th>
                  <th>Last used</th>
                </tr>
              </thead>
              <tbody>
                {usage.map((u) => (
                  <tr key={u.keyId}>
                    <td>
                      {u.name} <span className="mono tiny">{u.prefix}…</span>
                    </td>
                    <td>{u.requests.toLocaleString('en-IN')}</td>
                    <td>{u.tokens.toLocaleString('en-IN')}</td>
                    <td className="tiny">{u.lastUsedAt ? new Date(u.lastUsedAt).toLocaleString('en-IN') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card card-pad" id="docs">
        <div className="between wrap" style={{ marginBottom: 8 }}>
          <h2 className="h2">How to call it</h2>
          <span className="badge badge-brand mono">{BRAND.apiBaseUrl}</span>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          OpenAI-compatible. Base URL <span className="mono">{BRAND.apiBaseUrl}</span>, model{' '}
          <span className="mono">{model}</span>, header <span className="mono">Authorization: Bearer sk-arc-…</span>.
        </p>

        <div className="stack" style={{ gap: 10 }}>
          <div>
            <div className="code-lang" style={{ marginBottom: 4 }}>cURL</div>
            <pre className="mono" style={{ margin: 0, padding: 14, borderRadius: 12, background: 'var(--code-bg)', color: '#e6edf3', overflowX: 'auto', fontSize: '0.8rem', lineHeight: 1.6 }}>
{`curl ${BRAND.apiBaseUrl}/chat/completions \\
  -H "Authorization: Bearer <your-key>" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"${model}","stream":true,"messages":[{"role":"user","content":"Hello"}]}'`}
            </pre>
          </div>
          <div>
            <div className="code-lang" style={{ marginBottom: 4 }}>Python</div>
            <pre className="mono" style={{ margin: 0, padding: 14, borderRadius: 12, background: 'var(--code-bg)', color: '#e6edf3', overflowX: 'auto', fontSize: '0.8rem', lineHeight: 1.6 }}>
{`from openai import OpenAI

client = OpenAI(base_url="${BRAND.apiBaseUrl}", api_key="sk-arc-...")
r = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "Hello"}],
)
print(r.choices[0].message.content)`}
            </pre>
          </div>
          <div>
            <div className="code-lang" style={{ marginBottom: 4 }}>JavaScript</div>
            <pre className="mono" style={{ margin: 0, padding: 14, borderRadius: 12, background: 'var(--code-bg)', color: '#e6edf3', overflowX: 'auto', fontSize: '0.8rem', lineHeight: 1.6 }}>
{`const res = await fetch("${BRAND.apiBaseUrl}/chat/completions", {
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
            </pre>
          </div>
        </div>

        <p className="tiny" style={{ marginBottom: 0, marginTop: 10 }}>
          Keys are stored as a prefix only — we never keep the secret. Lost a key? Revoke it and create a new one.
          Other endpoints: <span className="mono">GET {BRAND.apiBaseUrl}/models</span>.
        </p>
      </div>

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="h2" style={{ marginBottom: 4 }}>
              Create API key
            </h2>
            <p className="muted" style={{ marginTop: 0 }}>
              This calls <span className="mono tiny">POST /admin/keys</span> on your gateway with the admin token, server-side.
            </p>
            <form className="stack" onSubmit={create}>
              <div>
                <label className="label">Key name</label>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={40} placeholder="My laptop" />
              </div>
              <div className="grid-3">
                <div>
                  <label className="label">Requests / min</label>
                  <input className="input" type="number" min={1} max={600} value={rpm} onChange={(e) => setRpm(Number(e.target.value))} />
                </div>
                <div>
                  <label className="label">Requests / day</label>
                  <input className="input" type="number" min={1} value={dailyRequests} onChange={(e) => setDailyRequests(Number(e.target.value))} />
                </div>
                <div>
                  <label className="label">Tokens / day</label>
                  <input className="input" type="number" min={1000} step={1000} value={dailyTokens} onChange={(e) => setDailyTokens(Number(e.target.value))} />
                </div>
              </div>
              {error && <div className="notice notice-err">{error}</div>}
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Creating…' : 'Create key'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {rawKey && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2 className="h2" style={{ marginBottom: 4 }}>
              Copy your key now
            </h2>
            <p className="muted" style={{ marginTop: 0 }}>
              This is the only time the full key is shown. We store only the prefix.
            </p>
            <div
              className="mono"
              style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--surface-2)', wordBreak: 'break-all', fontSize: '0.82rem' }}
            >
              {rawKey}
            </div>
            <div className="notice notice-warn" style={{ marginTop: 12 }}>
              Treat this like a password. Anyone with it can spend your gateway quota.
            </div>
            <div className="row" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => void copy()}>
                {copied ? 'Copied' : 'Copy key'}
              </button>
              <button className="btn btn-primary" onClick={() => setRawKey(null)}>
                I have saved it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
