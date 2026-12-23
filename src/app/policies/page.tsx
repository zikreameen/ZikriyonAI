import type { Metadata } from 'next';
import SupportForm from '@/components/SupportForm';
import { BRAND } from '@/lib/brand';
import { REWARDS, CREDIT_INR } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Help, FAQ & policies' };

const FAQ: [string, string][] = [
  [
    'What is a ZIK Credit?',
    '1 ZIK Credit = ₹0.01. You never deal with tokens — recharge, chat, and we give you the best access for your balance.',
  ],
  [
    'How much does a message cost?',
    'Fast chat ₹0.05–0.20, normal chat ₹0.20–0.50, research chat ₹0.50–2. Research tasks: basic ₹0.50, normal ₹1–3, deep ₹5–10, maximum ₹10–25. The exact cost shows under every answer.',
  ],
  [
    'Do credits expire?',
    'Yes, per pack (7 days to 365 days). The No-Expiry pack and Lifetime Supporter credits never expire. Spending uses the soonest-expiring credits first.',
  ],
  [
    'What is Smart Balance Mode?',
    'When your balance is low, we switch to a lighter model, shorter context and no deep research so basic chat keeps working. You can turn it off in Wallet.',
  ],
  [
    'What is an AI credit advance?',
    'A small advance of AI credits (not cash). It is repaid automatically from your next recharge — unused advance credits are simply returned.',
  ],
];

export default function PoliciesPage() {
  return (
    <div className="page" style={{ paddingTop: 24, paddingBottom: 40, maxWidth: 900 }}>
      <h1 className="h1" style={{ marginBottom: 6 }}>
        Help, FAQ & policies
      </h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 22 }}>
        {BRAND.company} · Founder {BRAND.founder} · <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a>
      </p>

      <section id="faq" className="card card-pad" style={{ marginBottom: 16 }}>
        <h2 className="h2" style={{ marginBottom: 8 }}>
          How it works
        </h2>
        {FAQ.map(([q, a]) => (
          <details className="details" key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        <details className="details" style={{ borderBottom: 'none' }}>
          <summary>How do I pay?</summary>
          <p>
            Every plan and pack is paid by UPI straight to our own UPI ID, <span className="mono">{BRAND.upiId}</span> — no
            payment gateway in the middle. Place the order, scan the QR or open your UPI app, then paste the 12-digit UTR.
            Our team matches it with the bank credit and your ZIK Credits appear in the wallet.
          </p>
        </details>
        <details className="details" style={{ borderBottom: 'none' }}>
          <summary>What do referrals and daily rewards give?</summary>
          <p>
            A referral pays {REWARDS.referral.inviter} credits to you and {REWARDS.referral.invitee} credits to the friend who
            joins with your code. The daily login reward is a small top-up of credits, once per day.
          </p>
        </details>
        <details className="details" style={{ borderBottom: 'none' }}>
          <summary>Where do the API keys live?</summary>
          <p>
            Keys are minted on our EC2 gateway with the admin token, server-side only. We store the key ID, name and prefix —
            never the secret. The full <span className="mono">sk-arc-…</span> value is shown to you once, at creation.
          </p>
        </details>
      </section>

      <section id="refund" className="card card-pad" style={{ marginBottom: 16 }}>
        <h2 className="h2">Refund policy</h2>
        <p className="muted">
          UPI payments: write to us from Billing → Request a refund with your order ID; approved refunds go back to the same
          UPI ID. Unused credits of a refunded order are removed from your wallet. Credits already spent are not refundable.
          Write to us from Billing → Request a refund.
        </p>
      </section>

      <section id="fair-use" className="card card-pad" style={{ marginBottom: 16 }}>
        <h2 className="h2">Fair-use policy</h2>
        <p className="muted">
          Passes and &ldquo;unlimited&rdquo; basic chat are for personal use. We apply per-minute and per-day limits to keep
          Zikriyon AI fast for everyone, and may slow or pause accounts that automate or abuse the service.
        </p>
      </section>

      <section id="advance" className="card card-pad" style={{ marginBottom: 16 }}>
        <h2 className="h2">AI credit advance terms</h2>
        <p className="muted">
          Advances are AI credits, not money. They are recovered automatically from your next recharge. Limits: Emergency 1
          per 7 days · Small 2 per month · Student 1 per month. We may refuse advances to protect against abuse.
        </p>
      </section>

      <section id="privacy" className="card card-pad" style={{ marginBottom: 16 }}>
        <h2 className="h2">Privacy policy</h2>
        <p className="muted">
          Chats are stored on your device and, when you sign in, in your private cloud space. Payments go by UPI straight to
          our own UPI ID; we only keep your order ID and the 12-digit UTR you enter, never your UPI PIN or bank login.
        </p>
        <p className="muted">
          On this deployment your chats are stored in our own database on our own server, tied to your account. Passwords are
          hashed with bcrypt and never stored in plain text. Sessions are HttpOnly signed cookies; signing out revokes the
          session server-side. We keep a usage log (model, token counts, credits, latency, error status) so billing and abuse
          limits work. We do not sell personal data. Write to {BRAND.supportEmail} to ask for a copy or deletion of your data.
        </p>
      </section>

      <section id="terms" className="card card-pad" style={{ marginBottom: 16 }}>
        <h2 className="h2">Terms of service</h2>
        <p className="muted">
          Zikriyon AI is a service of {BRAND.company} ({BRAND.companyShort}), founded by {BRAND.founder}, offered at{' '}
          {BRAND.domain}. By creating an account you agree to these terms.
        </p>
        <ul className="muted" style={{ lineHeight: 1.7, paddingLeft: 20 }}>
          <li>
            <b>Credits, not money.</b> ZIK Credits are prepaid units of AI usage priced at ₹{CREDIT_INR.toFixed(2)} each.
            They are not a bank balance, earn no interest and cannot be transferred between accounts.
          </li>
          <li>
            <b>Your account.</b> Keep your password safe. You are responsible for activity under your account, including API
            keys you create. Keys are shown once — revoke any key you think has leaked.
          </li>
          <li>
            <b>Acceptable use.</b> Do not use the service to break the law, to harm others, to generate malware or sexual
            content involving minors, or to attack or overload the service. We may suspend accounts that do.
          </li>
          <li>
            <b>AI answers can be wrong.</b> The model is small and runs on our own hardware. Verify anything important —
            medical, legal, financial or safety-related — with a qualified professional.
          </li>
          <li>
            <b>Availability.</b> The gateway runs on our own EC2 server. We aim for high uptime but do not guarantee
            uninterrupted service; failed turns are not charged.
          </li>
          <li>
            <b>Changes.</b> Prices, plans and limits come from a single catalog file and may change. Material changes are
            announced on this page before they apply to new purchases.
          </li>
          <li>
            <b>Governing law.</b> These terms are governed by the laws of India, with courts in Bihar, India having
            jurisdiction.
          </li>
        </ul>
      </section>

      <section id="api" className="card card-pad" style={{ marginBottom: 16 }}>
        <h2 className="h2">Developer API</h2>
        <p className="muted">
          Base URL <span className="mono">{BRAND.apiBaseUrl}</span> · model <span className="mono">zikriyonai-7b</span> ·
          header <span className="mono">Authorization: Bearer sk-arc-…</span>. Create and revoke keys on the{' '}
          <a href="/keys" style={{ color: 'var(--primary)', fontWeight: 650 }}>
            API keys page
          </a>
          .
        </p>
        <pre
          className="mono"
          style={{ margin: '10px 0 0', padding: 14, borderRadius: 12, background: 'var(--code-bg)', color: '#e6edf3', overflowX: 'auto', fontSize: '0.8rem', lineHeight: 1.6 }}
        >
{`curl ${BRAND.apiBaseUrl}/chat/completions \\
  -H "Authorization: Bearer sk-arc-..." \\
  -H "Content-Type: application/json" \\
  -d '{"model":"zikriyonai-7b","stream":true,"messages":[{"role":"user","content":"Hello"}]}'`}
        </pre>
        <p className="tiny" style={{ marginBottom: 0, marginTop: 8 }}>
          Other endpoints: <span className="mono">GET {BRAND.apiBaseUrl}/models</span>. The API is OpenAI-compatible, so the
          official OpenAI SDKs work with just the base URL and key swapped.
        </p>
      </section>

      <section id="contact" className="card card-pad">
        <h2 className="h2" style={{ marginBottom: 4 }}>
          Contact support
        </h2>
        <p className="muted" style={{ marginTop: 0, marginBottom: 14 }}>
          This writes a real support ticket to our database — {BRAND.supportEmail}. Accepted bug reports earn +100 credits.
        </p>
        <SupportForm />
      </section>
    </div>
  );
}
