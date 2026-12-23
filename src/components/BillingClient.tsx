'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { GROUPS, PLANS, planCredits, type Plan } from '@/lib/catalog';

type Overview = {
  balance: number;
  dailyRewardCredits: number;
  dailyRewardAvailable: boolean;
  referral: { code: string; invited: number; inviterReward: number; inviteeReward: number };
  transactions: { id: string; delta: number; balanceAfter: number; kind: string; note: string | null; createdAt: string }[];
  orders: { id: string; orderId: string; name: string; amountInr: number; credits: number; status: string; utr: string | null; createdAt: string; submittedAt: string | null; approvedAt: string | null }[];
  student: { id: string; status: string; college: string; createdAt: string; note: string | null } | null;
  upiId: string;
  upiName: string;
};

type Payment = {
  order: { id: string; orderId: string; name: string; amountInr: number; credits: number; status: string };
  payment: { upiId: string; upiName: string; note: string; upiLink: string; qr: string };
};

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const credits = (n: number) => `${n.toLocaleString('en-IN')} credits`;

function statusBadge(status: string) {
  const cls = status === 'paid' ? 'badge-ok' : status === 'rejected' ? 'badge-err' : status === 'submitted' ? 'badge-warn' : 'badge';
  return <span className={`badge ${cls}`}>{status}</span>;
}

export default function BillingClient() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('recharge');
  const [pay, setPay] = useState<Payment | null>(null);
  const [utr, setUtr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showStudent, setShowStudent] = useState(false);
  const [student, setStudent] = useState({ fullName: '', college: '', course: '', year: '', studentEmail: '', proofUrl: '' });

  const load = useCallback(async () => {
    const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
    const me = (await meRes.json()) as { user: unknown | null };
    if (!me.user) {
      setAuthed(false);
      return;
    }
    setAuthed(true);
    const res = await fetch('/api/billing/overview', { cache: 'no-store' });
    const d = (await res.json()) as Overview & { error?: string };
    if (!res.ok) {
      setError(d.error ?? 'Could not load your wallet.');
      return;
    }
    setData(d);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const plansByGroup = useMemo(() => {
    const map = new Map<string, Plan[]>();
    for (const p of PLANS) {
      const list = map.get(p.group) ?? [];
      list.push(p);
      map.set(p.group, list);
    }
    return map;
  }, []);

  async function buy(plan: Plan) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/billing/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: plan.id }),
      });
      const d = (await res.json()) as Payment & { error?: string };
      if (!res.ok) {
        setError(d.error ?? `Could not create the order (${res.status}).`);
        return;
      }
      setPay(d);
      setUtr('');
    } finally {
      setBusy(false);
    }
  }

  async function submitUtr(e: React.FormEvent) {
    e.preventDefault();
    if (!pay) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/billing/submit-utr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: pay.order.orderId, utr }),
      });
      const d = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(d.error ?? 'Could not submit the UTR.');
        return;
      }
      setPay(null);
      setNotice(d.message ?? 'UTR submitted.');
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  async function claimDaily() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/billing/daily-reward', { method: 'POST' });
      const d = (await res.json()) as { message?: string; balance?: number; error?: string };
      if (!res.ok) {
        setError(d.error ?? 'Could not claim the reward.');
        return;
      }
      setNotice(d.message ?? null);
      if (typeof d.balance === 'number') {
        window.dispatchEvent(new CustomEvent('zik:credits', { detail: { balance: d.balance } }));
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function submitStudent(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/billing/student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(student),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(d.error ?? 'Could not submit the student request.');
        return;
      }
      setShowStudent(false);
      setNotice('Student verification submitted. Our team reviews it within a working day.');
      await load();
    } finally {
      setBusy(false);
    }
  }

  function copyText(text: string, label: string) {
    void navigator.clipboard.writeText(text).then(() => setNotice(`${label} copied.`));
  }

  if (authed === false) {
    return (
      <div className="page" style={{ paddingTop: 40, paddingBottom: 40, maxWidth: 560 }}>
        <div className="card card-pad">
          <h1 className="h1">Wallet & billing</h1>
          <p className="muted">
            Sign in to recharge with UPI, track orders and keep your ZIK Credits. 1 ZIK Credit = ₹0.01.
          </p>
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

  const visiblePlans = plansByGroup.get(tab) ?? [];

  return (
    <div className="page" style={{ paddingTop: 24, paddingBottom: 40 }}>
      <div className="between wrap" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="h1">Wallet & billing</h1>
          <p className="muted" style={{ marginTop: 4, marginBottom: 0 }}>
            UPI straight to <b>{data?.upiId ?? 'zikreameen@okhdfcbank'}</b> · 1 ZIK Credit = ₹0.01 · every payment is
            verified by hand before credits land.
          </p>
        </div>
        <button className="btn btn-ghost" onClick={() => void load()} disabled={busy}>
          Refresh
        </button>
      </div>

      {error && <div className="notice notice-err" style={{ marginBottom: 12 }}>{error}</div>}
      {notice && <div className="notice notice-ok" style={{ marginBottom: 12 }}>{notice}</div>}

      <div className="grid-3" style={{ marginBottom: 16 }}>
        <div className="card card-pad">
          <div className="tiny">ZIK Credit balance</div>
          <div style={{ fontSize: '1.9rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            {(data?.balance ?? 0).toLocaleString('en-IN')}
          </div>
          <div className="tiny">≈ {inr((data?.balance ?? 0) / 100)} of AI usage</div>
        </div>
        <div className="card card-pad">
          <div className="tiny">Daily login reward</div>
          <div style={{ fontSize: '1.9rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            +{data?.dailyRewardCredits ?? 0}
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => void claimDaily()} disabled={busy || !data?.dailyRewardAvailable}>
            {data?.dailyRewardAvailable ? 'Claim today' : 'Claimed today'}
          </button>
        </div>
        <div className="card card-pad">
          <div className="tiny">Your referral code</div>
          <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 800, letterSpacing: '0.02em' }}>
            {data?.referral.code ?? '—'}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => data && copyText(`${window.location.origin}/signup?ref=${data.referral.code}`, 'Referral link')}
            >
              Copy invite link
            </button>
            <span className="tiny">{data?.referral.invited ?? 0} joined</span>
          </div>
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="between wrap" style={{ marginBottom: 12 }}>
          <h2 className="h2">Catalog</h2>
          <span className="tiny">All prices and credits come from zikriyon-catalog.js</span>
        </div>
        <div className="tabs" style={{ marginBottom: 14 }}>
          {GROUPS.filter((g) => (plansByGroup.get(g.id) ?? []).length > 0).map((g) => (
            <button key={g.id} className={`tab ${tab === g.id ? 'active' : ''}`} onClick={() => setTab(g.id)}>
              {g.label}
            </button>
          ))}
        </div>

        <div className="grid-3">
          {visiblePlans.map((p) => {
            const amount = planCredits(p);
            const price = typeof p.price === 'number' ? p.price : null;
            const buyable = price !== null && price > 0 && amount > 0;
            return (
              <div key={p.id} className="plan-card">
                <div className="between">
                  <b style={{ fontSize: '0.92rem' }}>{p.name}</b>
                  {p.badge && <span className="badge badge-brand">{p.badge}</span>}
                </div>
                <div className="plan-price">
                  {price === null ? 'Custom' : price === 0 ? 'Free' : inr(price)}
                  {p.period && p.period !== 'once' ? <small> /{p.period}</small> : null}
                </div>
                <div className="tiny">
                  {amount > 0 ? credits(amount) : p.dailyCredits ? `${p.dailyCredits} credits/day` : 'No credit grant'}
                  {p.validityDays ? ` · valid ${p.validityDays} days` : ''}
                </div>
                {p.modeText && <div className="tiny">{p.modeText}</div>}
                {buyable ? (
                  <button className="btn btn-primary btn-sm" onClick={() => void buy(p)} disabled={busy}>
                    Pay with UPI
                  </button>
                ) : (
                  <a className="btn btn-ghost btn-sm" href="mailto:support@zeaipc.in?subject=Zikriyon%20AI%20plan%20enquiry">
                    Contact sales
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="card card-pad">
          <h2 className="h2" style={{ marginBottom: 10 }}>
            Your orders
          </h2>
          {!data?.orders.length ? (
            <p className="muted" style={{ margin: 0 }}>No orders yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Item</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="mono tiny">{o.orderId}</td>
                      <td className="tiny">
                        {o.name}
                        <br />
                        <span className="tiny">{credits(o.credits)}</span>
                      </td>
                      <td>{inr(o.amountInr)}</td>
                      <td>{statusBadge(o.status)}</td>
                      <td>
                        {o.status === 'pending' && (
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() =>
                              setPay({
                                order: { id: o.id, orderId: o.orderId, name: o.name, amountInr: o.amountInr, credits: o.credits, status: o.status },
                                payment: {
                                  upiId: data.upiId,
                                  upiName: data.upiName,
                                  note: `${o.orderId} ZikriyonAI`,
                                  upiLink: `upi://pay?pa=${encodeURIComponent(data.upiId)}&pn=${encodeURIComponent(data.upiName)}&am=${o.amountInr.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`${o.orderId} ZikriyonAI`)}`,
                                  qr: '',
                                },
                              })
                            }
                          >
                            Pay now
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

        <div className="card card-pad">
          <h2 className="h2" style={{ marginBottom: 10 }}>
            Wallet activity
          </h2>
          {!data?.transactions.length ? (
            <p className="muted" style={{ margin: 0 }}>No transactions yet.</p>
          ) : (
            <div className="stack" style={{ gap: 4 }}>
              {data.transactions.map((t) => (
                <div className="kv" key={t.id}>
                  <span>
                    {t.note ?? t.kind}
                    <br />
                    <span className="tiny">{new Date(t.createdAt).toLocaleString('en-IN')}</span>
                  </span>
                  <span style={{ color: t.delta > 0 ? 'var(--ok)' : 'var(--text-2)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {t.delta > 0 ? '+' : ''}
                    {t.delta.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card card-pad">
        <div className="between wrap">
          <div>
            <h2 className="h2">Student discount</h2>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              {data?.student
                ? `Your request: ${data.student.status} · ${data.student.college}`
                : 'Verified students get the student catalog rates. Submit your details for review.'}
            </p>
          </div>
          <button className="btn btn-ghost" onClick={() => setShowStudent(true)} disabled={!!data?.student && data.student.status === 'pending'}>
            {data?.student?.status === 'pending' ? 'Under review' : 'Request verification'}
          </button>
        </div>
      </div>

      {/* ---------- UPI payment modal ---------- */}
      {pay && (
        <div className="modal-backdrop" onClick={() => setPay(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="h2" style={{ marginBottom: 2 }}>
              Pay {inr(pay.order.amountInr)} by UPI
            </h2>
            <p className="muted" style={{ marginTop: 0 }}>
              {pay.order.name} · {credits(pay.order.credits)} · order <span className="mono">{pay.order.orderId}</span>
            </p>

            {pay.payment.qr ? (
              <img src={pay.payment.qr} alt="UPI QR code" width={220} height={220} style={{ display: 'block', margin: '0 auto 12px', borderRadius: 12 }} />
            ) : null}

            <div className="kv">
              <span>UPI ID</span>
              <span className="mono">
                {pay.payment.upiId}{' '}
                <button className="btn btn-ghost btn-sm" onClick={() => copyText(pay.payment.upiId, 'UPI ID')}>
                  Copy
                </button>
              </span>
            </div>
            <div className="kv">
              <span>Amount</span>
              <span>{inr(pay.order.amountInr)}</span>
            </div>
            <div className="kv">
              <span>Note to include</span>
              <span className="mono tiny">{pay.payment.note}</span>
            </div>

            <div className="row" style={{ margin: '12px 0' }}>
              <a className="btn btn-primary grow" href={pay.payment.upiLink}>
                Open UPI app
              </a>
            </div>

            <form className="stack" onSubmit={submitUtr}>
              <div>
                <label className="label">12-digit UTR from your UPI app</label>
                <input
                  className="input mono"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="e.g. 123456789012"
                  inputMode="numeric"
                  required
                  pattern="\d{12}"
                />
              </div>
              {error && <div className="notice notice-err">{error}</div>}
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setPay(null)}>
                  Later
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting || utr.length !== 12}>
                  {submitting ? 'Submitting…' : 'I have paid — submit UTR'}
                </button>
              </div>
            </form>
            <p className="tiny" style={{ marginBottom: 0, marginTop: 10 }}>
              We never ask for your UPI PIN. Credits are added after our team matches your UTR with the bank credit.
            </p>
          </div>
        </div>
      )}

      {/* ---------- student modal ---------- */}
      {showStudent && (
        <div className="modal-backdrop" onClick={() => setShowStudent(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="h2" style={{ marginBottom: 4 }}>
              Student verification
            </h2>
            <p className="muted" style={{ marginTop: 0 }}>
              We check the details by hand. Use your college email if you have one.
            </p>
            <form className="stack" onSubmit={submitStudent}>
              <div className="grid-2">
                <div>
                  <label className="label">Full name</label>
                  <input className="input" required value={student.fullName} onChange={(e) => setStudent({ ...student, fullName: e.target.value })} />
                </div>
                <div>
                  <label className="label">College</label>
                  <input className="input" required value={student.college} onChange={(e) => setStudent({ ...student, college: e.target.value })} />
                </div>
                <div>
                  <label className="label">Course</label>
                  <input className="input" required value={student.course} onChange={(e) => setStudent({ ...student, course: e.target.value })} placeholder="B.Tech CSE" />
                </div>
                <div>
                  <label className="label">Year</label>
                  <input className="input" required value={student.year} onChange={(e) => setStudent({ ...student, year: e.target.value })} placeholder="2nd year" />
                </div>
              </div>
              <div>
                <label className="label">Student email</label>
                <input className="input" type="email" required value={student.studentEmail} onChange={(e) => setStudent({ ...student, studentEmail: e.target.value })} />
              </div>
              <div>
                <label className="label">ID card link (optional)</label>
                <input className="input" value={student.proofUrl} onChange={(e) => setStudent({ ...student, proofUrl: e.target.value })} placeholder="https://drive.google.com/…" />
              </div>
              {error && <div className="notice notice-err">{error}</div>}
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowStudent(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
