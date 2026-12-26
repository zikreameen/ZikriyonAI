'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Drawer, { type Conversation } from './Drawer';
import { copyText, toast } from '@/lib/ui';
import { chatToJson, chatToMarkdown, chatToText, downloadText, printChat, type ExportMsg } from '@/lib/chatExport';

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
    function onRefresh() {
      void load();
    }
    window.addEventListener('zik:refresh-conversations', onRefresh);
    return () => {
      window.removeEventListener('zik:open', onOpen);
      window.removeEventListener('zik:refresh-conversations', onRefresh);
    };
  }, [load]);

  // session badalne par list refresh
  useEffect(() => {
    void load();
  }, [pathname, load]);

  // App-like swipe: left edge se right swipe -> drawer khule; drawer khula ho to left swipe -> band
  useEffect(() => {
    const EDGE = 36; // startX isse kam = edge se shuru
    const MIN_DX = 55; // minimum horizontal travel
    let startX = 0;
    let startY = 0;
    let tracking = false;
    let ignore = false;

    const isIgnored = (target: EventTarget | null) => {
      const el = target as Element | null;
      if (!el || typeof el.closest !== 'function') return false;
      return !!el.closest(
        'pre, code, .code-block, .code-content, .code-preview-frame, .table-wrap, .zik-code, input, textarea, select, [data-no-swipe]',
      );
    };

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        tracking = false;
        return;
      }
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      ignore = isIgnored(e.target);
      tracking = true;
    };

    const onEnd = (e: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      if (ignore) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      // mostly horizontal hi maano, vertical scroll kabhi na toote
      if (Math.abs(dx) < MIN_DX || Math.abs(dy) > Math.abs(dx) * 0.75) return;

      if (!open && startX < EDGE && dx > 0) {
        setOpen(true);
        void load();
      } else if (open && dx < 0) {
        setOpen(false);
      }
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchend', onEnd);
    };
  }, [open, load]);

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

  async function renameConversation(id: string, title: string) {
    const res = await fetch(`/api/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) {
      toast('Rename nahi hua', 'error');
      return;
    }
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
    toast('Chat ka naam badal gaya', 'success');
  }


  async function shareConversation(id: string) {
    const res = await fetch(`/api/conversations/${id}/share`, { method: 'POST' });
    if (!res.ok) {
      toast('Share link nahi bana', 'error');
      return;
    }
    const d = (await res.json()) as { token: string };
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, shareToken: d.token } : c)));
    const url = `${window.location.origin}/share/${d.token}`;
    await copyText(url).catch(() => undefined);
    toast('Read-only link copy ho gaya', 'success');
  }

  async function revokeShare(id: string) {
    const res = await fetch(`/api/conversations/${id}/share`, { method: 'DELETE' });
    if (!res.ok) {
      toast('Revoke nahi hua', 'error');
      return;
    }
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, shareToken: null } : c)));
    toast('Share link band ho gaya', 'success');
  }

  async function pinConversation(id: string, pinned: boolean) {
    const res = await fetch(`/api/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pinned }),
    });
    if (!res.ok) {
      toast('Pin nahi hua', 'error');
      return;
    }
    setConversations((prev) =>
      [...prev.map((c) => (c.id === id ? { ...c, pinned } : c))].sort((a, b) => {
        if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }),
    );
    toast(pinned ? 'Chat pin ho gayi' : 'Pin hat gaya', 'success');
  }

  async function exportConversation(id: string, format: 'md' | 'json' | 'txt' | 'print') {
    const res = await fetch(`/api/conversations/${id}`, { cache: 'no-store' });
    if (!res.ok) {
      toast('Chat load nahi hui', 'error');
      return;
    }
    const d = (await res.json()) as { conversation: { title: string }; messages: ExportMsg[] };
    const msgs = d.messages.filter((m) => m.role === 'user' || m.role === 'assistant');
    const title = d.conversation.title || 'chat';
    const safe = title.replace(/[^a-z0-9]+/gi, '-').slice(0, 40) || 'chat';
    if (format === 'md') downloadText(`${safe}.md`, chatToMarkdown(title, msgs), 'text/markdown');
    else if (format === 'json') downloadText(`${safe}.json`, chatToJson(title, msgs), 'application/json');
    else if (format === 'txt') downloadText(`${safe}.txt`, chatToText(title, msgs), 'text/plain');
    else printChat(title, msgs);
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

  function startIncognitoChat() {
    setOpen(false);
    if (pathname !== '/') {
      router.push('/');
      setTimeout(() => document.dispatchEvent(new CustomEvent('zik:incognito-chat')), 400);
    } else {
      document.dispatchEvent(new CustomEvent('zik:incognito-chat'));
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
      onRename={(id, title) => void renameConversation(id, title)}
      onShare={(id) => void shareConversation(id)}
      onRevoke={(id) => void revokeShare(id)}
      onPin={(id, pinned) => void pinConversation(id, pinned)}
      onExport={(id, format) => void exportConversation(id, format)}
      onNew={newChat}
      onIncognito={startIncognitoChat}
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
