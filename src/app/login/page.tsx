import { Suspense } from 'react';
import AuthPageForm from '@/components/legacy/AuthPageForm';

export const metadata = { title: 'Sign In' };

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <AuthPageForm mode="login" />
    </Suspense>
  );
}
