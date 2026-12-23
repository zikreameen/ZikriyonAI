import AuthPageForm from '@/components/legacy/AuthPageForm';

export const metadata = { title: 'Sign In' };

export default function LoginPage() {
  return <AuthPageForm mode="login" />;
}
