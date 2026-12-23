import Link from 'next/link';
import { BRAND } from '@/lib/brand';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <span>
          © {new Date().getFullYear()} {BRAND.company} · Founder {BRAND.founder} ·{' '}
          <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a>
        </span>
        <span className="row" style={{ gap: 14, flexWrap: 'wrap' }}>
          <Link href="/policies#privacy">Privacy</Link>
          <Link href="/policies#terms">Terms</Link>
          <Link href="/policies#refund">Refund</Link>
          <Link href="/policies#faq">FAQ</Link>
          <span className="mono" title="Build stamp">
            v{BRAND.version} · {BRAND.build}
          </span>
        </span>
      </div>
    </footer>
  );
}
