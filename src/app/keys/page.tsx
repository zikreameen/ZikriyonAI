import KeysClient from '@/components/KeysClient';

export const metadata = { title: 'API keys' };
export const dynamic = 'force-dynamic';

export default function KeysPage() {
  return <KeysClient />;
}
