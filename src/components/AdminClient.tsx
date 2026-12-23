'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type Stats = {
  totals: {
    users: number;
    revenueInr: number;
    creditsSold: number;
    pendingOrders: number;
    submittedOrders: number;
    chatsLast7Days: number;
    creditsSpent: number;
    activeKeys: number;
  };
  recentUsage: { id: string; email: string; model: string; credits: number; tokens: number; status: string; error: string | null; createdAt: string }[];
  recentUsers: { id: string; email: string; name: string | null; role: string; credits: number; createdAt: string }[];
};

type Order = {
  id: string;
  orderId: string;
  buyer: string;
  buyerName: string | null;
  name: string;
  amountInr: number;
  credits: number;
  status: string;
  utr: string | null;
  note: string | null;
  createdAt: string;
  submittedAt: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
};

type StudentReq = {
  id: string;
  email: string;
  fullName: string;
  college: string;
  course: string;
  year: string;
  studentEmail: string;
  proofUrl: string | null;
  status: string;
  createdAt: string;
};

type UserRow = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  credits: number;
  lifetime: number;
  conversations: number;
  orders: number;
  keys: number;
  createdAt: string;
  lastLoginAt: string | null;
};

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export default function AdminClient() {
  const [state, setState] = useState<'loading' | 'denied' | 'ok'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'orders' | 'students' | 'users'>('orders');
  const [orderStatus, setOrderStatus] = useState('submitted');
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [students, setStudents] = useState<StudentReq[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [query, setQuery] = useState('');

  const loadStats = useCallback(async () => {
    const res = await fetch('/api/admin/stats', { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      setState('denied');
      return;
    }
    const d = (await res.json()) as Stats & { error?: string };
    if (!res.ok) {
      setError(d.error ?? 'Could not load stats.');
      setState('ok');
      return;
    }
    setStats(d);
    setState('ok');
  }, []);

  const loadOrders = useCallback(async (status: string) => {
    const res = await fetch(`/api/admin/orders?status=${status}`, { cache: 'no-store' });
    const d = (await res.json()) as { orders: Order[]; error?: string };
    if (res.ok) setOrders(d.orders);
    else setError(d.error ?? 'Could not load orders.');
  }, []);

  const loadStudents = useCallback(async () => {
    const res = await fetch('/api/admin/students?status=pending', { cache: 'no-store' });
    const d = (await res.json()) as { requests: StudentReq[]; error?: string };
    if (res.ok) setStudents(d.requests);
    else setError(d.error ?? 'Could not load student requests.');
  }, []);

  const loadUsers = useCallback(async (q: string) => {
    const res = await fetch(`/api/admin/users?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
    const d = (await res.json()) as { users: UserRow[]; error?: string };
    if (res.ok) setUsers(d.users);
    else setError(d.error ?? 'Could not load users.');
  }, []);

  useEffect(() => {
    void loadStats();
    void loadOrders(orderStatus);
    void loadStudents();
    void loadUsers('');
  }, [loadStats, loadOrders, loadStudents, loadUsers, orderStatus]);

  async function act(order: Order, action: 'approve' | 'reject') {
    let reason: string | undefined;
    if (action === 'reject') {
      const input = prompt(`Reject ${order.orderId}? Optional reason for the customer:`);
      if (input === null) return;
      reason = input || undefined;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/orders/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, action, reason }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(d.error ?? 'Action failed.');
        return;
      }
      setNotice(action === 'approve' ? `Approved ${order.orderId} — credits added.` : `Rejected ${order.orderId}.`);
      await Promise.all([loadOrders(orderStatus), loadStats()]);
    } finally {
      setBusy(false);
    }
  }

  async function studentAct(req: StudentReq, action: 'approve' | 'reject') {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/students/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: req.id, action }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(d.error ?? 'Action failed.');
        return;
      }
      setNotice(`${action === 'approve' ? 'Approved' : 'Rejected'} ${req.fullName}.`);
      await loadStudents();
    } finally {
      setBusy(false);
    }
  }

  if (state === 'denied') {
    return (
      <div className="page" style={{ paddingTop: 40, paddingBottom: 40, maxWidth: 560 }}>
        <div className="card card-pad">
          <h1 className="h1">Owner panel</h1>
          <p className="muted">
            This page needs an account with the ADMIN role. Sign in with the owner email set in <span className="mono">ADMIN_EMAIL</span>{' '}
            (run <span className="mono">npm run db:seed</span> once to create it).
          </p>
          <Link className="btn btn-primary" href="/login">
            Go to login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ paddingTop: 24, paddingBottom: 40 }}>
      <div className="between wrap" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="h1">Owner panel</h1>
          <p className="muted" style={{ marginTop: 4, marginBottom: 0 }}>
            Approve UPI payments, review students, watch usage. Every action is written to the database.
          </p>
        </div>
        <button
          className="btn btn-ghost"
          onClick={() => {
            void loadStats();
            void loadOrders(orderStatus);
            void loadStudents();
            void loadUsers(query);
          }}
          disabled={busy}
        >
          Refresh
        </button>
      </div>

      {error && <div className="notice notice-err" style={{ marginBottom: 12 }}>{error}</div>}
      {notice && <div className="notice notice-ok" style={{ marginBottom: 12 }}>{notice}</div>}

      <div className="grid-4" style={{ marginBottom: 16 }}>
        {[
          ['Users', stats?.totals.users ?? 0],
          ['UPI collected', inr(stats?.totals.revenueInr ?? 0)],
          ['Awaiting review', stats?.totals.submittedOrders ?? 0],
          ['Chats (7d)', stats?.totals.chatsLast7Days ?? 0],
          ['Credits sold', (stats?.totals.creditsSold ?? 0).toLocaleString('en-IN')],
          ['Credits spent', (stats?.totals.creditsSpent ?? 0).toLocaleString('en-IN')],
          ['Active API keys', stats?.totals.activeKeys ?? 0],
          ['Pending orders', stats?.totals.pendingOrders ?? 0],
        ].map(([label, value]) => (
          <div className="stat" key={String(label)}>
            <b>{value}</b>
            <small>{label}</small>
          </div>
        ))}
      </div>

      <div className="tabs" style={{ marginBottom: 14 }}>
        <button className={`tab ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
          Orders
        </button>
        <button className={`tab ${tab === 'students' ? 'active' : ''}`} onClick={() => setTab('students')}>
          Students ({students.length})
        </button>
        <button className={`tab ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
          Users
        </button>
      </div>

      {tab === 'orders' && (
        <div className="card card-pad">
          <div className="between wrap" style={{ marginBottom: 10 }}>
            <h2 className="h2">Orders</h2>
            <div className="tabs">
              {['submitted', 'pending', 'paid', 'rejected', 'all'].map((s) => (
                <button key={s} className={`tab ${orderStatus === s ? 'active' : ''}`} onClick={() => setOrderStatus(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          {orders.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>Nothing in this bucket.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Buyer</th>
                    <th>Item</th>
                    <th>Amount</th>
                    <th>UTR</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="mono tiny">
                        {o.orderId}
                        <br />
                        <span className="tiny">{new Date(o.createdAt).toLocaleString('en-IN')}</span>
                      </td>
                      <td className="tiny">
                        {o.buyerName || o.buyer}
                        <br />
                        <span className="tiny">{o.buyer}</span>
                      </td>
                      <td className="tiny">
                        {o.name}
                        <br />
                        <span className="tiny">{o.credits.toLocaleString('en-IN')} credits</span>
                      </td>
                      <td>{inr(o.amountInr)}</td>
                      <td className="mono tiny">{o.utr ?? '—'}</td>
                      <td>
                        <span className="badge">{o.status}</span>
                      </td>
                      <td>
                        {(o.status === 'submitted' || o.status === 'pending') && (
                          <div className="row" style={{ gap: 4 }}>
                            <button className="btn btn-primary btn-sm" onClick={() => void act(o, 'approve')} disabled={busy}>
                              Approve
                            </button>
                            <button className="btn btn-danger btn-sm" onClick={() => void act(o, 'reject')} disabled={busy}>
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'students' && (
        <div className="card card-pad">
          <h2 className="h2" style={{ marginBottom: 10 }}>
            Pending student verifications
          </h2>
          {students.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>No pending requests.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>College</th>
                    <th>Course</th>
                    <th>Email</th>
                    <th>Proof</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td>{s.fullName}</td>
                      <td className="tiny">{s.college}</td>
                      <td className="tiny">
                        {s.course} · {s.year}
                      </td>
                      <td className="tiny">{s.studentEmail}</td>
                      <td className="tiny">
                        {s.proofUrl ? (
                          <a href={s.proofUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>
                            link
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <div className="row" style={{ gap: 4 }}>
                          <button className="btn btn-primary btn-sm" onClick={() => void studentAct(s, 'approve')} disabled={busy}>
                            Approve
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => void studentAct(s, 'reject')} disabled={busy}>
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="card card-pad">
          <div className="between wrap" style={{ marginBottom: 10 }}>
            <h2 className="h2">Users</h2>
            <div className="row">
              <input
                className="input"
                style={{ width: 220 }}
                placeholder="Search email or name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void loadUsers(query);
                }}
              />
              <button className="btn btn-ghost btn-sm" onClick={() => void loadUsers(query)}>
                Search
              </button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Credits</th>
                  <th>Chats</th>
                  <th>Orders</th>
                  <th>Keys</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="tiny">
                      {u.name || '—'}
                      <br />
                      <span className="tiny">{u.email}</span>
                    </td>
                    <td>
                      <span className={`badge ${u.role === 'ADMIN' ? 'badge-brand' : ''}`}>{u.role}</span>
                    </td>
                    <td>{u.credits.toLocaleString('en-IN')}</td>
                    <td>{u.conversations}</td>
                    <td>{u.orders}</td>
                    <td>{u.keys}</td>
                    <td className="tiny">{new Date(u.createdAt).toLocaleDateString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <h2 className="h2" style={{ marginBottom: 10 }}>
          Recent chat usage
        </h2>
        {!stats?.recentUsage.length ? (
          <p className="muted" style={{ margin: 0 }}>No chats logged yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>User</th>
                  <th>Model</th>
                  <th>Tokens</th>
                  <th>Credits</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentUsage.map((u) => (
                  <tr key={u.id}>
                    <td className="tiny">{new Date(u.createdAt).toLocaleString('en-IN')}</td>
                    <td className="tiny">{u.email}</td>
                    <td className="tiny">{u.model}</td>
                    <td>{u.tokens}</td>
                    <td>{u.credits}</td>
                    <td>
                      <span className={`badge ${u.status === 'ok' ? 'badge-ok' : u.status === 'aborted' ? 'badge-warn' : 'badge-err'}`}>{u.status}</span>
                      {u.error && <div className="tiny truncate" style={{ maxWidth: 260 }} title={u.error}>{u.error}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
