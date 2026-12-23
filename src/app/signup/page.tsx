import { Suspense } from 'react';
import AuthForm from '@/components/AuthForm';

export const metadata = { title: 'Sign up' };

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="page" style={{ paddingTop: 40 }}>Loading…</div>}>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
