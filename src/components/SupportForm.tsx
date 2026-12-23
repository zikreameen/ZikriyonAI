'use client';

import { useState } from 'react';

export default function SupportForm() {
  const [form, setForm] = useState({ name: '', email: '', type: 'contact', orderId: '', message: '' });
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('busy');
    setError(null);
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(d.error ?? 'Could not send the message.');
        setState('idle');
        return;
      }
      setState('done');
      setForm({ name: '', email: '', type: 'contact', orderId: '', message: '' });
    } catch {
      setError('Network error.');
      setState('idle');
    }
  }

  if (state === 'done') {
    return (
      <div className="notice notice-ok">
        Ticket created. Our team replies within one working day — we will write to the email you gave.
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: 10 }} onClick={() => setState('idle')}>
          Send another
        </button>
      </div>
    );
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="grid-2">
        <div>
          <label className="label">Your name</label>
          <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="label">Topic</label>
          <select className="select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="contact">General question</option>
            <option value="refund">Refund request</option>
            <option value="bug">Report a bug</option>
            <option value="sales">Sales / bulk credits</option>
          </select>
        </div>
        <div>
          <label className="label">Order ID (for refunds)</label>
          <input className="input mono" value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })} placeholder="ZEA-XXXXXXXX" />
        </div>
      </div>
      <div>
        <label className="label">Message</label>
        <textarea className="textarea" required minLength={10} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
      </div>
      {error && <div className="notice notice-err">{error}</div>}
      <button className="btn btn-primary" type="submit" disabled={state === 'busy'}>
        {state === 'busy' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
