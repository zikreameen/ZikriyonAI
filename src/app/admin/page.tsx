import AdminClient from '@/components/AdminClient';

export const metadata = { title: 'Owner panel' };
export const dynamic = 'force-dynamic';

export default function AdminPage() {
  return <AdminClient />;
}
