import { Suspense } from 'react';
import AuthPageForm from '@/components/legacy/AuthPageForm';

export const metadata = { title: 'Sign Up' };

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <AuthPageForm mode="signup" />
    </Suspense>
  );
}
