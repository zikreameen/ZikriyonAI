'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Drawer, { type Conversation } from './Drawer';
import { toast } from '@/lib/ui';

type Me = { user: { id: string; email: string; name: string | null; role: string; credits: number } | null };

/**
 * Ek hi drawer poore app ke liye (root layout me). Pehle ye sirf chat page ke andar tha,
 * isliye /keys, /billing jaise pages par menu button kuch nahi karta tha.
 */
export default function AppDrawer() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [me, setMe] = useState<Me['user']>(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      const d = (await meRes.json()) as Me;
      setMe(d.user);
      if (!d.user) {
        setConversations([]);
        return;
      }
      const res = await fetch('/api/conversations', { cache: 'no-store' });
      if (res.ok) {
        const c = (await res.json()) as { conversations: Conversation[] };
        setConversations(c.conversations);
      }
    } catch {
      /* offline */
    }
  }, []);

  useEffect(() => {
    function onOpen(e: Event) {
      if ((e as CustomEvent<string>).detail !== 'drawer') return;
      setOpen(true);
      void load();
    }
    window.addEventListener('zik:open', onOpen);
    return () => window.removeEventListener('zik:open', onOpen);
  }, [load]);

  // session badalne par list refresh
  useEffect(() => {
    void load();
  }, [pathname, load]);

  function go(href: string) {
    setOpen(false);
    if (href === '/' || !href) router.push('/');
    else router.push(href);
  }

  async function openConversation(id: string) {
    setOpen(false);
    if (pathname !== '/') router.push(`/?c=${id}`);
    else window.dispatchEvent(new CustomEvent('zik:open-chat', { detail: id }));
  }

  async function deleteConversation(id: string) {
    if (!confirm('Delete this conversation?')) return;
    const res = await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      toast('Could not delete', 'error');
      return;
    }
    toast('Conversation deleted', 'success');
    setConversations((prev) => prev.filter((c) => c.id !== id));
  }

  async function clearAll() {
    if (!conversations.length) {
      toast('No conversations to clear', 'info');
      return;
    }
    if (!confirm('Delete ALL conversations? This cannot be undone.')) return;
    for (const c of conversations) await fetch(`/api/conversations/${c.id}`, { method: 'DELETE' });
    setConversations([]);
    toast('All conversations deleted', 'success');
  }

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setOpen(false);
    window.location.href = '/';
  }

  function newChat() {
    setOpen(false);
    if (pathname !== '/') {
      router.push('/');
      setTimeout(() => document.dispatchEvent(new CustomEvent('zik:new-chat')), 400);
    } else {
      document.dispatchEvent(new CustomEvent('zik:new-chat'));
    }
  }

  return (
    <Drawer
      open={open}
      onClose={() => setOpen(false)}
      conversations={conversations}
      activeId={null}
      onOpen={(id) => void openConversation(id)}
      onDelete={(id) => void deleteConversation(id)}
      onNew={newChat}
      onClearAll={() => void clearAll()}
      user={me}
      onSignOut={() => void signOut()}
      credits={me?.credits ?? null}
      search={search}
      onSearch={setSearch}
      onNavigate={go}
    />
  );
}
