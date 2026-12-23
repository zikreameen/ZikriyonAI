import type { Metadata } from 'next';
import Link from 'next/link';
import SupportForm from '@/components/legacy/SupportForm';
import CodeSample from '@/components/legacy/CodeSample';
import { BRAND } from '@/lib/brand';
import { REWARDS, CREDIT_INR } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Help & Policies' };

const FAQ: [string, string][] = [
  ['What is a ZIK Credit?', '1 ZIK Credit = ₹0.01. You never deal with tokens — recharge, chat, and we give you the best access for your balance.'],
  [
    'How much does a message cost?',
    'Fast chat ₹0.05–0.20, normal chat ₹0.20–0.50, research chat ₹0.50–2. Research tasks: basic ₹0.50, normal ₹1–3, deep ₹5–10, maximum ₹10–25. The exact cost shows under every answer.',
  ],
  ['Do credits expire?', 'Yes, per pack (7 days to 365 days). The No-Expiry pack and Lifetime Supporter credits never expire. Spending uses the soonest-expiring credits first.'],
  ['What is Smart Balance Mode?', 'When your balance is low, we switch to a lighter model, shorter context and no deep research so basic chat keeps working. You can turn it off in Wallet.'],
  ['What is an AI credit advance?', 'A small advance of AI credits (not cash). It is repaid automatically from your next recharge — unused advance credits are simply returned.'],
  ['How do I pay?', `Every plan and pack is paid by UPI straight to our own UPI ID, ${BRAND.upiId} — no payment gateway in the middle. Place the order, scan the QR or open your UPI app, then paste the 12-digit UTR. Our team matches it with the bank credit and your ZIK Credits appear in the wallet.`],
  ['What do referrals and daily rewards give?', `A referral pays ${REWARDS.referral.inviter} credits to you and ${REWARDS.referral.invitee} credits to the friend who joins with your code. The daily login reward is a small top-up of credits, once per day.`],
  ['Where do the API keys live?', 'Keys are minted on our EC2 gateway with the admin token, server-side only. We store the key ID, name and prefix — never the secret. The full sk-arc-… value is shown to you once, at creation.'],
];

export default function PoliciesPage() {
  return (
    <main className="container" id="container">
      <div className="zik-center" style={{ padding: '10px 0 18px' }}>
        <div className="zik-sheet-ico">
          <span className="material-symbols-rounded">gavel</span>
        </div>
        <h3>Help, FAQ &amp; policies</h3>
        <p>
          {BRAND.company} · Founder {BRAND.founder} ·{' '}
          <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a>
        </p>
      </div>

      <div className="zik-h">How it works</div>
      <div className="zik-prose">
        {FAQ.map(([q, a]) => (
          <details key={q} style={{ padding: '9px 0', borderBottom: '1px solid var(--border)' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '.84rem' }}>{q}</summary>
            <p style={{ marginTop: 6 }}>{a}</p>
          </details>
        ))}
      </div>

      <div className="zik-h">Policies</div>
      <div className="zik-prose" id="refund">
        <h4>Refund policy</h4>
        <p>
          UPI payments: write to us from Billing → Request a refund with your order ID; approved refunds go back to the same UPI
          ID. Unused credits of a refunded order are removed from your wallet. Credits already spent are not refundable.
        </p>
        <h4>Fair-use policy</h4>
        <p>
          Passes and “unlimited” basic chat are for personal use. We apply per-minute and per-day limits to keep Zikriyon AI fast
          for everyone, and may slow or pause accounts that automate or abuse the service.
        </p>
        <h4>AI credit advance terms</h4>
        <p>
          Advances are AI credits, not money. They are recovered automatically from your next recharge. Limits: Emergency 1 per 7
          days · Small 2 per month · Student 1 per month. We may refuse advances to protect against abuse.
        </p>
        <h4 id="privacy">Privacy</h4>
        <p>
          Chats are stored on your device and, when you sign in, in your private cloud space. Payments go by UPI straight to our
          own UPI ID; we only keep your order ID and the 12-digit UTR you enter, never your UPI PIN or bank login. On this
          deployment your chats are stored in our own PostgreSQL database, tied to your account. Passwords are hashed with bcrypt.
          Sessions are HttpOnly signed cookies; signing out revokes the session server-side. Write to {BRAND.supportEmail} to ask
          for a copy or deletion of your data.
        </p>
        <h4 id="terms">Terms of service</h4>
        <p>
          Zikriyon AI is a service of {BRAND.company} ({BRAND.companyShort}), founded by {BRAND.founder}, offered at{' '}
          {BRAND.domain}. By creating an account you agree to these terms.
        </p>
        <ul>
          <li>
            <b>Credits, not money.</b> ZIK Credits are prepaid units of AI usage priced at ₹{CREDIT_INR.toFixed(2)} each. They are
            not a bank balance, earn no interest and cannot be transferred between accounts.
          </li>
          <li>
            <b>Your account.</b> Keep your password safe. You are responsible for activity under your account, including API keys
            you create. Keys are shown once — revoke any key you think has leaked.
          </li>
          <li>
            <b>Acceptable use.</b> Do not use the service to break the law, to harm others, to generate malware or sexual content
            involving minors, or to attack or overload the service.
          </li>
          <li>
            <b>AI answers can be wrong.</b> Verify anything important — medical, legal, financial or safety-related — with a
            qualified professional.
          </li>
          <li>
            <b>Governing law.</b> These terms are governed by the laws of India, with courts in Bihar, India having jurisdiction.
          </li>
        </ul>
      </div>

      <div className="zik-h" id="api">
        Developer API
      </div>
      <div className="zik-info">
        Base URL <b>{BRAND.apiBaseUrl}</b> · model <b>zikriyonai-7b</b> · header <b>Authorization: Bearer sk-arc-…</b>. Create and
        revoke keys on the{' '}
        <Link href="/keys" style={{ color: 'var(--primary)', fontWeight: 700 }}>
          API keys page
        </Link>
        .
      </div>
      <CodeSample
        lang="cURL"
        code={`curl ${BRAND.apiBaseUrl}/chat/completions \\
  -H "Authorization: Bearer sk-arc-..." \\
  -H "Content-Type: application/json" \\
  -d '{"model":"zikriyonai-7b","stream":true,"messages":[{"role":"user","content":"Hello"}]}'`}
      />
      <div className="zik-note">
        Other endpoints: <code>GET {BRAND.apiBaseUrl}/models</code>. Official Python SDK: <code>pip install zeaipc</code> —{' '}
        <code>from zeaipc import ZikriyonAI</code>.
      </div>

      <div className="zik-h">Contact support</div>
      <div className="zik-info">
        This writes a real support ticket to our database — {BRAND.supportEmail}. Accepted bug reports earn +100 credits.
      </div>
      <SupportForm />
    </main>
  );
}
