'use client';

import { useState } from 'react';
import { toast } from '@/lib/ui';

export default function SupportForm() {
  const [form, setForm] = useState({ name: '', email: '', type: 'contact', orderId: '', message: '' });
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(d.error ?? 'Could not send the message', 'error');
        return;
      }
      toast('Ticket created — we reply within one working day', 'success');
      setForm({ name: '', email: '', type: 'contact', orderId: '', message: '' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="zik-grid2">
        <div className="zik-field">
          <label className="zik-label">Your name</label>
          <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="zik-field">
          <label className="zik-label">Email</label>
          <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div className="zik-field">
          <label className="zik-label">Topic</label>
          <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="contact">General question</option>
            <option value="refund">Refund request</option>
            <option value="bug">Report a bug</option>
            <option value="sales">Sales / bulk credits</option>
          </select>
        </div>
        <div className="zik-field">
          <label className="zik-label">Order ID (for refunds)</label>
          <input className="input" value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })} placeholder="ZEA-XXXXXXXX" />
        </div>
      </div>
      <div className="zik-field">
        <label className="zik-label">Message</label>
        <textarea className="input" rows={4} required minLength={10} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
      </div>
      <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
        <span className="material-symbols-rounded">send</span> {busy ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
