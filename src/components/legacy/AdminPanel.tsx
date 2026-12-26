'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '@/lib/ui';
import CopyChip from './CopyChip';

type Stats = {
  totals: { users: number; revenueInr: number; creditsSold: number; pendingOrders: number; submittedOrders: number; chatsLast7Days: number; creditsSpent: number; activeKeys: number };
  recentUsage: { id: string; email: string; model: string; credits: number; tokens: number; status: string; error: string | null; createdAt: string }[];
};

type Order = { id: string; orderId: string; buyer: string; buyerName: string | null; name: string; amountInr: number; credits: number; status: string; utr: string | null; createdAt: string };
type StudentReq = { id: string; email: string; fullName: string; college: string; course: string; year: string; studentEmail: string; proofUrl: string | null };
type UserRow = { id: string; email: string; name: string | null; role: string; credits: number; conversations: number; orders: number; keys: number; createdAt: string };

const inr = (n: number) => `₹${(Number.isFinite(n) ? n : 0).toLocaleString('en-IN')}`;

export default function AdminPanel() {
  const [state, setState] = useState<'loading' | 'denied' | 'ok'>('loading');
  const [tab, setTab] = useState<'orders' | 'students' | 'users'>('orders');
  const [orderStatus, setOrderStatus] = useState('submitted');
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [students, setStudents] = useState<StudentReq[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [qId, setQId] = useState('');
  const [qAmount, setQAmount] = useState('');
  const [qReason, setQReason] = useState('');
  const [qBusy, setQBusy] = useState(false);
  const [qNotice, setQNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const qBoxRef = useRef<HTMLDivElement | null>(null);

  const loadStats = useCallback(async () => {
    const r = await fetch('/api/admin/stats', { cache: 'no-store' });
    if (r.status === 401 || r.status === 403) {
      setState('denied');
      return;
    }
    setStats((await r.json()) as Stats);
    setState('ok');
  }, []);

  const loadOrders = useCallback(async (s: string) => {
    const r = await fetch(`/api/admin/orders?status=${s}`, { cache: 'no-store' });
    if (r.ok) setOrders(((await r.json()) as { orders: Order[] }).orders);
  }, []);

  const loadStudents = useCallback(async () => {
    const r = await fetch('/api/admin/students?status=pending', { cache: 'no-store' });
    if (r.ok) setStudents(((await r.json()) as { requests: StudentReq[] }).requests);
  }, []);

  const loadUsers = useCallback(async () => {
    const r = await fetch('/api/admin/users', { cache: 'no-store' });
    if (r.ok) setUsers(((await r.json()) as { users: UserRow[] }).users);
  }, []);

  async function applyCredits(e: React.FormEvent) {
    e.preventDefault();
    const identifier = qId.trim();
    const amount = Number(qAmount);
    if (!identifier) {
      setQNotice({ ok: false, text: 'Email ya User ID daalo.' });
      return;
    }
    if (!Number.isInteger(amount) || amount === 0) {
      setQNotice({ ok: false, text: 'Amount 0 ke alawa poora number daalo (jaise 5000 ya -100).' });
      return;
    }
    setQBusy(true);
    setQNotice(null);
    try {
      const res = await fetch('/api/admin/users/credits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, amount, reason: qReason.trim() || undefined }),
      });
      const d = (await res.json()) as { balanceCredits?: number; email?: string; error?: string };
      if (!res.ok) {
        setQNotice({ ok: false, text: d.error ?? 'Adjust nahi hua.' });
        return;
      }
      const newBalance = d.balanceCredits ?? 0;
      setQNotice({
        ok: true,
        text: `${amount > 0 ? '+' : ''}${amount} credits · ${d.email ?? identifier} ka naya balance ${newBalance.toLocaleString('en-IN')}`,
      });
      setQAmount('');
      setQReason('');
      // users list turant update + stats refresh
      setUsers((prev) =>
        prev.map((u) => (u.id === d.email || u.email.toLowerCase() === String(d.email ?? '').toLowerCase() ? { ...u, credits: newBalance } : u)),
      );
      await Promise.all([loadStats(), loadUsers()]);
    } catch (err) {
      setQNotice({ ok: false, text: err instanceof Error ? err.message : 'Network error' });
    } finally {
      setQBusy(false);
    }
  }

  useEffect(() => {
    void loadStats();
    void loadOrders(orderStatus);
    void loadStudents();
    void loadUsers();
  }, [loadStats, loadOrders, loadStudents, loadUsers, orderStatus]);

  async function act(o: Order, action: 'approve' | 'reject') {
    let reason: string | undefined;
    if (action === 'reject') {
      const input = prompt(`Reject ${o.orderId}? Optional reason:`);
      if (input === null) return;
      reason = input || undefined;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/admin/orders/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: o.id, action, reason }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(d.error ?? 'Action failed', 'error');
        return;
      }
      toast(action === 'approve' ? `Approved ${o.orderId} — credits added` : `Rejected ${o.orderId}`, 'success');
      await Promise.all([loadOrders(orderStatus), loadStats()]);
    } finally {
      setBusy(false);
    }
  }

  async function studentAct(s: StudentReq, action: 'approve' | 'reject') {
    const res = await fetch('/api/admin/students/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: s.id, action }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast(d.error ?? 'Action failed', 'error');
      return;
    }
    toast(`${action === 'approve' ? 'Approved' : 'Rejected'} ${s.fullName}`, 'success');
    await loadStudents();
  }

  if (state === 'denied') {
    return (
      <main className="container" id="container">
        <div className="zik-center">
          <div className="zik-sheet-ico">
            <span className="material-symbols-rounded">admin_panel_settings</span>
          </div>
          <h3>Owner panel</h3>
          <p>
            Needs an account with the ADMIN role. Sign in with the owner email from <code>ADMIN_EMAIL</code>.
          </p>
        </div>
        <Link className="btn btn-primary btn-block" href="/login">
          <span className="material-symbols-rounded">login</span> Go to login
        </Link>
      </main>
    );
  }

  return (
    <main className="container" id="container">
      <div className="card card-pad" ref={qBoxRef} style={{ marginBottom: 12, scrollMarginTop: 80 }}>
        <h2 className="h2" style={{ marginBottom: 4 }}>
          Quick Credit Adjust
        </h2>
        <p className="muted" style={{ marginBottom: 10 }}>
          Kisi bhi user ko credits do ya kaato — email ya User ID se. Positive = grant, negative = deduct.
        </p>
        <form onSubmit={applyCredits} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input
            className="input"
            placeholder="Email or User ID (e.g. user@example.com)"
            value={qId}
            onChange={(e) => setQId(e.target.value)}
            autoComplete="off"
            maxLength={120}
          />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="input"
              type="number"
              step="1"
              inputMode="numeric"
              placeholder="Amount — 5000 ya -100"
              value={qAmount}
              onChange={(e) => setQAmount(e.target.value)}
              style={{ flex: '1 1 160px' }}
            />
            <input
              className="input"
              placeholder="Reason (optional) — Owner testing"
              value={qReason}
              onChange={(e) => setQReason(e.target.value)}
              maxLength={200}
              style={{ flex: '2 1 220px' }}
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={qBusy}>
            <span className="material-symbols-rounded">add_card</span>
            {qBusy ? 'Applying…' : 'Apply Credits'}
          </button>
        </form>
        {qNotice && (
          <p
            style={{
              margin: '8px 0 0',
              fontSize: '.8rem',
              fontWeight: 600,
              color: qNotice.ok ? 'var(--ok)' : 'var(--err)',
            }}
            role="status"
          >
            {qNotice.text}
          </p>
        )}
      </div>

      <div className="zik-grid3">
        {[
          ['Users', stats?.totals?.users ?? 0],
          ['UPI collected', inr(stats?.totals?.revenueInr ?? 0)],
          ['Awaiting', stats?.totals?.submittedOrders ?? 0],
          ['Chats 7d', stats?.totals?.chatsLast7Days ?? 0],
          ['Credits sold', (stats?.totals?.creditsSold ?? 0).toLocaleString('en-IN')],
          ['Credits spent', (stats?.totals?.creditsSpent ?? 0).toLocaleString('en-IN')],
        ].map(([k, v]) => (
          <div className="zik-stat" key={String(k)}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>

      <div className="zik-quick" style={{ marginTop: 12 }}>
        {(['orders', 'students', 'users'] as const).map((t) => (
          <button key={t} className={`zik-chip ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            <span className="material-symbols-rounded">{t === 'orders' ? 'receipt_long' : t === 'students' ? 'school' : 'group'}</span>
            {t}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <>
          <div className="zik-quick" style={{ marginTop: 10 }}>
            {['submitted', 'pending', 'paid', 'rejected', 'all'].map((s) => (
              <button key={s} className={`zik-chip ${orderStatus === s ? 'active' : ''}`} onClick={() => setOrderStatus(s)}>
                {s}
              </button>
            ))}
          </div>
          <div className="zik-list" style={{ marginTop: 10 }}>
            {orders.length === 0 ? (
              <div className="zik-empty">
                <span className="material-symbols-rounded">inbox</span>
                <p>Nothing in this bucket.</p>
              </div>
            ) : (
              orders.map((o) => (
                <div className="zik-item" key={o.id}>
                  <div className="ic">
                    <span className="material-symbols-rounded">receipt</span>
                  </div>
                  <div className="meta">
                    <b>
                      {o.orderId} · {inr(o.amountInr)}
                    </b>
                    <small>
                      {o.buyer} · {o.name} · ₹{o.amountInr} · {(o.credits ?? 0).toLocaleString('en-IN')} credits · {o.status}
                    </small>
                    <small style={{ marginTop: 3 }}>
                      {o.utr ? (
                        <>
                          UTR: <b className="mono">{o.utr}</b>{' '}
                          <CopyChip text={o.utr} label="Copy" copiedLabel="Copied" compact />
                          <span className="tiny"> · bank statement me isi UTR ko match karo, phir Approve dabao</span>
                        </>
                      ) : (
                        <span className="tiny">UTR nahi aaya — user ne abhi submit nahi kiya</span>
                      )}
                    </small>
                  </div>
                  {(o.status === 'submitted' || o.status === 'pending') && (
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button className="btn btn-primary" style={{ padding: '6px 10px', fontSize: '.7rem' }} onClick={() => void act(o, 'approve')} disabled={busy}>
                        Approve
                      </button>
                      <button className="btn btn-danger" style={{ padding: '6px 10px', fontSize: '.7rem' }} onClick={() => void act(o, 'reject')} disabled={busy}>
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}

      {tab === 'students' && (
        <div className="zik-list" style={{ marginTop: 10 }}>
          {students.length === 0 ? (
            <div className="zik-empty">
              <span className="material-symbols-rounded">school</span>
              <p>No pending student requests.</p>
            </div>
          ) : (
            students.map((s) => (
              <div className="zik-item" key={s.id}>
                <div className="ic">
                  <span className="material-symbols-rounded">school</span>
                </div>
                <div className="meta">
                  <b>{s.fullName}</b>
                  <small>
                    {s.college} · {s.course} · {s.year} · {s.studentEmail}
                  </small>
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button className="btn btn-primary" style={{ padding: '6px 10px', fontSize: '.7rem' }} onClick={() => void studentAct(s, 'approve')}>
                    Approve
                  </button>
                  <button className="btn btn-danger" style={{ padding: '6px 10px', fontSize: '.7rem' }} onClick={() => void studentAct(s, 'reject')}>
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="zik-list" style={{ marginTop: 10 }}>
          {users.map((u) => (
            <div className="zik-item" key={u.id}>
              <div className="ic">
                <span className="material-symbols-rounded">person</span>
              </div>
              <div className="meta">
                <b>{u.name || u.email}</b>
                <small>
                  {u.email} · {u.role} · {u.conversations} chats · {u.orders} orders · {u.keys} keys
                </small>
              </div>
              <span className="amt">{(u.credits ?? 0).toLocaleString('en-IN')}</span>
              <button
                className="btn btn-ghost btn-sm"
                style={{ marginLeft: 8 }}
                title="Manually grant or deduct credits"
                onClick={() => {
                  setQId(u.email);
                  setQAmount('');
                  setQReason('');
                  setQNotice(null);
                  qBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                  add_card
                </span>{' '}
                + / − Credits
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="zik-h">Recent chat usage</div>
      <div className="zik-list">
        {!(stats?.recentUsage?.length) ? (
          <div className="zik-empty">
            <span className="material-symbols-rounded">history</span>
            <p>No chats logged yet.</p>
          </div>
        ) : (
          (stats?.recentUsage ?? []).map((u) => (
            <div className="zik-item" key={u.id}>
              <div className="ic">
                <span className="material-symbols-rounded">{u.status === 'ok' ? 'bolt' : 'error'}</span>
              </div>
              <div className="meta">
                <b>{u.email}</b>
                <small>
                  {u.model} · {u.tokens} tokens · {u.credits} credits · {new Date(u.createdAt).toLocaleString('en-IN')}
                  {u.error ? ` · ${u.error.slice(0, 60)}` : ''}
                </small>
              </div>
              <span className="amt">{u.status}</span>
            </div>
          ))
        )}
      </div>
    </main>
  );
}
