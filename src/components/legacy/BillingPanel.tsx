'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { GROUPS, PLANS, planCredits, type Plan } from '@/lib/catalog';
import { copyText, toast } from '@/lib/ui';
import { BRAND } from '@/lib/brand';

type Overview = {
  balance: number;
  dailyRewardCredits: number;
  dailyRewardAvailable: boolean;
  referral: { code: string; invited: number; inviterReward: number; inviteeReward: number };
  transactions: { id: string; delta: number; balanceAfter: number; kind: string; note: string | null; createdAt: string }[];
  orders: { id: string; orderId: string; name: string; amountInr: number; credits: number; status: string; utr: string | null; createdAt: string }[];
  student: { id: string; status: string; college: string } | null;
  upiId: string;
  upiName: string;
};

type Payment = {
  order: { id: string; orderId: string; name: string; amountInr: number; credits: number };
  payment: { upiId: string; upiName: string; note: string; upiLink: string; qr: string };
};

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export default function BillingPanel() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [data, setData] = useState<Overview | null>(null);
  const [tab, setTab] = useState('recharge');
  const [pay, setPay] = useState<Payment | null>(null);
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<{ email: string; name: string | null } | null>(null);

  const load = useCallback(async () => {
    const me = await fetch('/api/auth/me', { cache: 'no-store' }).then((r) => r.json());
    if (!me.user) {
      setAuthed(false);
      return;
    }
    setAuthed(true);
    setMe(me.user ? { email: me.user.email, name: me.user.name } : null);
    const r = await fetch('/api/billing/overview', { cache: 'no-store' });
    const d = (await r.json()) as Overview & { error?: string };
    if (!r.ok) {
      toast(d.error ?? 'Could not load wallet', 'error');
      return;
    }
    setData(d);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const byGroup = useMemo(() => {
    const m = new Map<string, Plan[]>();
    for (const p of PLANS) {
      const list = m.get(p.group) ?? [];
      list.push(p);
      m.set(p.group, list);
    }
    return m;
  }, []);

  async function buy(plan: Plan) {
    setBusy(true);
    try {
      const res = await fetch('/api/billing/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: plan.id }),
      });
      const d = (await res.json()) as Payment & { error?: string };
      if (!res.ok) {
        toast(d.error ?? `Order failed (${res.status})`, 'error');
        return;
      }
      setPay(d);
      setUtr('');
    } finally {
      setBusy(false);
    }
  }

  async function claimFree(plan: Plan) {
    setBusy(true);
    try {
      const res = await fetch('/api/billing/claim-free', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: plan.id }),
      });
      const d = (await res.json()) as { balance?: number; order?: { credits: number }; error?: string };
      if (!res.ok) {
        toast(d.error ?? 'Activate nahi ho paya', 'error');
        return;
      }
      toast(`${plan.name} activate ho gaya — ${d.order?.credits ?? 0} credits mil gaye`, 'success');
      if (typeof d.balance === 'number') {
        window.dispatchEvent(new CustomEvent('zik:credits', { detail: { balance: d.balance } }));
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function requestAccess(plan: Plan) {
    setBusy(true);
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: me?.name || me?.email?.split('@')[0] || 'Customer',
          email: me?.email || 'unknown@example.com',
          type: 'sales',
          message: `Access request: ${plan.name} (${plan.id}) — ${plan.price !== null ? `₹${plan.price}` : 'custom pricing'}. Please enable it on my account.`,
        }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(d.error ?? 'Request bhej nahi paya', 'error');
        return;
      }
      toast('Request bhej di — team ek working day me reply karegi', 'success');
    } finally {
      setBusy(false);
    }
  }

  async function submitUtr(e: React.FormEvent) {
    e.preventDefault();
    if (!pay) return;
    setBusy(true);
    try {
      const res = await fetch('/api/billing/submit-utr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: pay.order.orderId, utr }),
      });
      const d = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        toast(d.error ?? 'Could not submit the UTR', 'error');
        return;
      }
      toast(d.message ?? 'UTR submitted', 'success');
      setPay(null);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function claimDaily() {
    const res = await fetch('/api/billing/daily-reward', { method: 'POST' });
    const d = (await res.json()) as { message?: string; balance?: number; error?: string };
    if (!res.ok) {
      toast(d.error ?? 'Could not claim', 'error');
      return;
    }
    toast(d.message ?? '', 'success');
    if (typeof d.balance === 'number') {
      window.dispatchEvent(new CustomEvent('zik:credits', { detail: { balance: d.balance } }));
    }
    await load();
  }

  if (authed === false) {
    return (
      <main className="container" id="container">
        <div className="zik-center">
          <div className="zik-sheet-ico">
            <span className="material-symbols-rounded">account_balance_wallet</span>
          </div>
          <h3>Wallet &amp; billing</h3>
          <p>Sign in to recharge with UPI and keep your ZIK Credits.</p>
        </div>
        <Link className="btn btn-primary btn-block" href="/login">
          <span className="material-symbols-rounded">login</span> Sign in
        </Link>
      </main>
    );
  }

  const plans = byGroup.get(tab) ?? [];

  return (
    <main className="container" id="container">
      <div className="zik-hero">
        <small>ZIK Credit balance</small>
        <div className="big">
          {(data?.balance ?? 0).toLocaleString('en-IN')}
          <span>credits</span>
        </div>
        <small style={{ textTransform: 'none', letterSpacing: 0, opacity: 0.9 }}>
          1 credit = ₹0.01 · UPI to {data?.upiId ?? 'zikreameen@okhdfcbank'}
        </small>
      </div>

      <div className="zik-grid3" style={{ marginTop: 11 }}>
        <div className="zik-stat">
          <small>Daily reward</small>
          <b>+{data?.dailyRewardCredits ?? 0}</b>
          <span>
            <button className="btn btn-primary" style={{ padding: '5px 10px', fontSize: '.7rem' }} onClick={() => void claimDaily()} disabled={!data?.dailyRewardAvailable}>
              {data?.dailyRewardAvailable ? 'Claim' : 'Claimed'}
            </button>
          </span>
        </div>
        <div className="zik-stat">
          <small>Referrals</small>
          <b>{data?.referral.invited ?? 0}</b>
          <span>
            aapko +{data?.referral.inviterReward ?? 200} · dost ko +{data?.referral.inviteeReward ?? 100}
          </span>
        </div>
        <div className="zik-stat">
          <small>Orders</small>
          <b>{data?.orders.length ?? 0}</b>
          <span>paid &amp; pending</span>
        </div>
      </div>

      <div className="zik-inline" style={{ marginTop: 11 }}>
        <button
          className="btn btn-ghost"
          style={{ flex: 1 }}
          onClick={() => {
            if (!data) return;
            copyText(`${location.origin}/signup?ref=${data.referral.code}`).then(() => toast('Invite link copied', 'success'));
          }}
        >
          <span className="material-symbols-rounded">link</span> Copy link
        </button>
        <a
          className="btn btn-ghost"
          style={{ flex: 1 }}
          href={`https://wa.me/?text=${encodeURIComponent(
            `Zikriyon AI try karo — mera referral code ${data?.referral.code ?? ''}. Signup par tumhe ${data?.referral.inviteeReward ?? 100} free credits milenge: ${typeof location !== 'undefined' ? location.origin : ''}/signup?ref=${data?.referral.code ?? ''}`,
          )}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="material-symbols-rounded">chat</span> WhatsApp
        </a>
        <a
          className="btn btn-ghost"
          style={{ flex: 1 }}
          href={`mailto:?subject=${encodeURIComponent('Zikriyon AI — invite')}&body=${encodeURIComponent(
            `Zikriyon AI try karo. Mera referral code: ${data?.referral.code ?? ''}
Signup par tumhe ${data?.referral.inviteeReward ?? 100} free credits milenge:
${typeof location !== 'undefined' ? location.origin : ''}/signup?ref=${data?.referral.code ?? ''}`,
          )}`}
        >
          <span className="material-symbols-rounded">mail</span> Email
        </a>
        <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => void load()}>
          <span className="material-symbols-rounded">refresh</span> Refresh
        </button>
      </div>

      <div className="zik-quick" style={{ marginTop: 12 }}>
        {GROUPS.filter((g) => (byGroup.get(g.id) ?? []).length > 0).map((g) => (
          <button key={g.id} className={`zik-chip ${tab === g.id ? 'active' : ''}`} onClick={() => setTab(g.id)}>
            <span className="material-symbols-rounded">{g.icon}</span>
            {g.label}
          </button>
        ))}
      </div>

      <div className="zik-plans" style={{ marginTop: 12 }}>
        {plans.map((p) => {
          const amount = planCredits(p);
          const price = typeof p.price === 'number' ? p.price : null;
          const buyable = price !== null && price > 0 && amount > 0;
          return (
            <div key={p.id} className="zik-plan">
              <h4>{p.name}</h4>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, letterSpacing: '-.02em' }}>
                {price === null ? 'Custom' : price === 0 ? 'Free' : inr(price)}
                {p.period && p.period !== 'once' ? <span style={{ fontSize: '.7rem', color: 'var(--text-3)' }}> /{p.period}</span> : null}
              </div>
              <div className="zik-row-sub">
                {amount > 0 ? `${amount.toLocaleString('en-IN')} credits` : 'No credit grant'}
                {p.validityDays ? ` · ${p.validityDays} days` : ''}
              </div>
              {p.modeText && <div className="zik-row-sub">{p.modeText}</div>}
              {buyable ? (
                <button className="btn btn-primary btn-block" style={{ marginTop: 'auto' }} onClick={() => void buy(p)} disabled={busy}>
                  Pay with UPI
                </button>
              ) : price === 0 && amount > 0 ? (
                <button className="btn btn-primary btn-block" style={{ marginTop: 'auto' }} onClick={() => void claimFree(p)} disabled={busy}>
                  Activate free
                </button>
              ) : price === 0 ? (
                <button className="btn btn-ghost btn-block" style={{ marginTop: 'auto' }} disabled>
                  Included
                </button>
              ) : price !== null ? (
                <button className="btn btn-ghost btn-block" style={{ marginTop: 'auto' }} onClick={() => void requestAccess(p)} disabled={busy}>
                  Request access
                </button>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto' }}>
                  <a className="btn btn-ghost btn-block" href={`mailto:${BRAND.supportEmail}?subject=${encodeURIComponent(`Zikriyon AI — ${p.name} enquiry`)}`}>
                    Email us
                  </a>
                  {BRAND.whatsapp ? (
                    <a
                      className="btn btn-ghost btn-block"
                      href={`https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(`Hi Zikriyon AI, mujhe ${p.name} ke baare me jaanna hai.`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      WhatsApp
                    </a>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="zik-h">Your orders</div>
      <div className="zik-list">
        {!data?.orders.length ? (
          <div className="zik-empty">
            <span className="material-symbols-rounded">receipt_long</span>
            <p>No orders yet.</p>
          </div>
        ) : (
          data.orders.map((o) => (
            <div className="zik-item" key={o.id}>
              <div className="ic">
                <span className="material-symbols-rounded">{o.status === 'paid' ? 'check_circle' : 'pending'}</span>
              </div>
              <div className="meta">
                <b>{o.name}</b>
                <small>
                  {o.orderId} · {inr(o.amountInr)} · {o.status}
                  {o.utr ? ` · UTR ${o.utr}` : ''}
                </small>
              </div>
              <span className="amt">{o.credits.toLocaleString('en-IN')}</span>
            </div>
          ))
        )}
      </div>

      <div className="zik-h">Wallet activity</div>
      <div className="zik-list">
        {!data?.transactions.length ? (
          <div className="zik-empty">
            <span className="material-symbols-rounded">history</span>
            <p>No transactions yet.</p>
          </div>
        ) : (
          data.transactions.map((t) => (
            <div className="zik-item" key={t.id}>
              <div className="ic">
                <span className="material-symbols-rounded">{t.delta > 0 ? 'add_circle' : 'remove_circle'}</span>
              </div>
              <div className="meta">
                <b>{t.note ?? t.kind}</b>
                <small>{new Date(t.createdAt).toLocaleString('en-IN')}</small>
              </div>
              <span className={`amt ${t.delta > 0 ? 'pos' : 'neg'}`}>
                {t.delta > 0 ? '+' : ''}
                {t.delta.toLocaleString('en-IN')}
              </span>
            </div>
          ))
        )}
      </div>

      <div className="zik-info" style={{ marginTop: 12 }}>
        Student discount:{' '}
        {data?.student ? <b>{data.student.status}</b> : <span>submit your college details for review</span>}
      </div>
      <Link className="btn btn-ghost btn-block" href="/policies#refund">
        <span className="material-symbols-rounded">currency_exchange</span> Refund policy &amp; support
      </Link>

      {pay && (
        <div className="modal active zik-sheet-modal">
          <div className="modal-card">
            <div className="modal-head">
              <h2>Pay {inr(pay.order.amountInr)}</h2>
              <button className="modal-close" onClick={() => setPay(null)}>
                <span className="material-symbols-rounded">close</span>
              </button>
            </div>
            <div className="modal-body">
              <div className="zik-center" style={{ padding: 0 }}>
                <p>
                  {pay.order.name} · {pay.order.credits.toLocaleString('en-IN')} credits · order {pay.order.orderId}
                </p>
              </div>
              {pay.payment.qr ? <img src={pay.payment.qr} alt="UPI QR" style={{ width: 200, height: 200, margin: '0 auto', borderRadius: 14 }} /> : null}
              <div className="zik-kv">
                <span>UPI ID</span>
                <b>
                  {pay.payment.upiId}{' '}
                  <button className="btn btn-ghost" style={{ padding: '3px 8px', fontSize: '.68rem' }} onClick={() => copyText(pay.payment.upiId).then(() => toast('UPI ID copied', 'success'))}>
                    Copy
                  </button>
                </b>
                <span>Amount</span>
                <b>{inr(pay.order.amountInr)}</b>
                <span>Note</span>
                <b>{pay.payment.note}</b>
              </div>
              <a className="btn btn-primary btn-block" href={pay.payment.upiLink}>
                <span className="material-symbols-rounded">open_in_new</span> Open UPI app
              </a>
              <form onSubmit={submitUtr} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="zik-field">
                  <label className="zik-label">12-digit UTR from your UPI app</label>
                  <input
                    className="input"
                    value={utr}
                    onChange={(e) => setUtr(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="123456789012"
                    inputMode="numeric"
                    required
                    pattern="\d{12}"
                  />
                </div>
                <button className="btn btn-primary btn-block" type="submit" disabled={busy || utr.length !== 12}>
                  {busy ? 'Submitting…' : 'I have paid — submit UTR'}
                </button>
              </form>
              <div className="zik-note">We never ask for your UPI PIN. Credits are added after our team matches your UTR.</div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
