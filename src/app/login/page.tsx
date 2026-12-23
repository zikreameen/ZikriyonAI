import { Suspense } from 'react';
import AuthForm from '@/components/AuthForm';

export const metadata = { title: 'Log in' };

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="page" style={{ paddingTop: 40 }}>Loading…</div>}>
      <AuthForm mode="login" />
    </Suspense>
  );
}
