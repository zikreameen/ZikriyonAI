'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Welcome from './legacy/Welcome';
import Messages, { nowTime, type Msg } from './legacy/Messages';
import Composer from './legacy/Composer';
import { openPanel, toast } from '@/lib/ui';
import type { Conversation } from './legacy/Drawer';

type Me = {
  user: { id: string; email: string; name: string | null; role: string; credits: number } | null;
  guestDailyMessages: number;
  model: string;
};

let seq = 0;
const newId = () => `m${Date.now()}-${seq++}`;

export default function ChatScreen() {
  const [me, setMe] = useState<Me | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [model, setModel] = useState('');
  const [search, setSearch] = useState('');
  const params = useSearchParams();
  const projectParam = params.get('project');
  const chatParam = params.get('c');
  const [projectId, setProjectId] = useState<string | null>(projectParam);

  const abortRef = useRef<AbortController | null>(null);
  const containerRef = useRef<HTMLElement | null>(null);

  const loadMe = useCallback(async () => {
    const r = await fetch('/api/auth/me', { cache: 'no-store' });
    const d = (await r.json()) as Me;
    setMe(d);
    setModel((m) => m || d.model);
  }, []);

  const loadConversations = useCallback(async () => {
    const r = await fetch('/api/conversations', { cache: 'no-store' });
    if (!r.ok) {
      setConversations([]);
      return;
    }
    const d = (await r.json()) as { conversations: Conversation[] };
    setConversations(d.conversations);
  }, []);

  useEffect(() => {
    function onModel(e: Event) {
      const m = (e as CustomEvent<string>).detail;
      if (m) setModel(m);
    }
    window.addEventListener('zik:model', onModel);
    try {
      const stored = localStorage.getItem('zik-model');
      if (stored) setModel(stored);
    } catch {
      /* private mode */
    }
    return () => window.removeEventListener('zik:model', onModel);
  }, []);

  useEffect(() => {
    void loadMe();
    void loadConversations();

    function onOpen(e: Event) {
      /* drawer root layout me hai (AppDrawer) */
    }
    function onNew() {
      newChat();
    }
    window.addEventListener('zik:open', onOpen);
    document.addEventListener('zik:new-chat', onNew);
    function onOpenChat(e: Event) {
      const id = (e as CustomEvent<string>).detail;
      if (id) void openConversation(id);
    }
    window.addEventListener('zik:open-chat', onOpenChat);
    return () => {
      window.removeEventListener('zik:open', onOpen);
      document.removeEventListener('zik:new-chat', onNew);
      window.removeEventListener('zik:open-chat', onOpenChat);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadMe, loadConversations]);

  useEffect(() => {
    if (chatParam) void openConversation(chatParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatParam]);

  useEffect(() => {
    setProjectId(projectParam);
  }, [projectParam]);

  useEffect(() => {
    document.body.classList.toggle('chats-active', messages.length > 0);
    const el = containerRef.current;
    if (el && messages.length > 0) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function newChat() {
    abortRef.current?.abort();
    setActiveId(null);
    setMessages([]);
  }

  async function openConversation(id: string) {
    if (busy) return;
    setActiveId(id);
    setMessages([]);
    const r = await fetch(`/api/conversations/${id}`, { cache: 'no-store' });
    if (!r.ok) {
      toast('Could not open that conversation', 'error');
      return;
    }
    const d = (await r.json()) as { messages: { id: string; role: string; content: string; credits: number; createdAt: string }[] };
    setMessages(
      d.messages
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m) => ({
          id: m.id,
          role: m.role as 'user' | 'assistant',
          content: m.content,
          time: nowTime(),
          credits: m.credits,
        })),
    );
  }

  async function deleteConversation(id: string) {
    if (!confirm('Delete this conversation?')) return;
    const r = await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
    if (!r.ok) {
      toast('Could not delete', 'error');
      return;
    }
    toast('Conversation deleted', 'success');
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) newChat();
  }

  async function clearAll() {
    if (!conversations.length) {
      toast('No conversations to clear', 'info');
      return;
    }
    if (!confirm('Delete ALL conversations? This cannot be undone.')) return;
    for (const c of conversations) {
      await fetch(`/api/conversations/${c.id}`, { method: 'DELETE' });
    }
    setConversations([]);
    newChat();
    toast('All conversations deleted', 'success');
  }

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' });
    location.href = '/';
  }

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || busy) return;

    setInput('');
    setBusy(true);

    const userMsg: Msg = { id: newId(), role: 'user', content, time: nowTime() };
    const botId = newId();
    setMessages((prev) => [...prev, userMsg, { id: botId, role: 'assistant', content: '', time: nowTime(), streaming: true }]);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: activeId,
          message: content,
          model: model || undefined,
          projectId: activeId ? undefined : projectId ?? undefined,
        }),
        signal: ctrl.signal,
      });

      if (!res.ok) {
        let message = `Request failed (${res.status})`;
        try {
          const j = (await res.json()) as { error?: string };
          if (j.error) message = j.error;
        } catch {
          /* not JSON */
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === botId ? { ...m, streaming: false, error: true, content: message } : m)),
        );
        toast(message, 'error');
        return;
      }

      if (!res.body) {
        toast('Empty response stream', 'error');
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let acc = '';

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const line = frame.split('\n').find((l) => l.startsWith('data:'));
          if (!line) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;

          let evt: {
            type: string;
            text?: string;
            message?: string;
            conversationId?: string;
            credits?: number;
            balance?: number;
            guestRemaining?: number;
          };
          try {
            evt = JSON.parse(payload);
          } catch {
            continue;
          }

          if (evt.type === 'meta' && evt.conversationId) {
            setActiveId(evt.conversationId);
          } else if (evt.type === 'delta' && evt.text) {
            acc += evt.text;
            setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, content: acc } : m)));
          } else if (evt.type === 'done') {
            setMessages((prev) =>
              prev.map((m) => (m.id === botId ? { ...m, streaming: false, credits: evt.credits } : m)),
            );
            if (typeof evt.balance === 'number') {
              window.dispatchEvent(new CustomEvent('zik:credits', { detail: { balance: evt.balance } }));
            }
            if (typeof evt.guestRemaining === 'number') {
              toast(`Guest messages left today: ${evt.guestRemaining}`, 'info');
            }
            void loadConversations();
          } else if (evt.type === 'error') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId ? { ...m, streaming: false, error: true, content: evt.message ?? 'Stream failed.' } : m,
              ),
            );
            toast(evt.message ?? 'Stream failed', 'error');
          }
        }
      }
      setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, streaming: false } : m)));
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === 'AbortError';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botId
            ? {
                ...m,
                streaming: false,
                stopped: aborted,
                content: m.content || (aborted ? 'Stopped.' : 'Network error — check your connection.'),
              }
            : m,
        ),
      );
      if (!aborted) toast(e instanceof Error ? e.message : 'Network error', 'error');
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  }

  function regenerate(index: number) {
    for (let i = index - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        setMessages((prev) => prev.slice(0, index));
        void send(messages[i].content);
        return;
      }
    }
  }

  const user = me?.user ?? null;

  return (
    <>
      <main className="container" id="container" ref={containerRef}>
        {messages.length === 0 && (
          <Welcome
            onPick={(p) => {
              if (!user) {
                toast(`Guest mode: ${me?.guestDailyMessages ?? 3} free messages per day`, 'info');
              }
              void send(p);
            }}
          />
        )}
        <Messages
          messages={messages}
          onRegenerate={regenerate}
          onEdit={(i) => {
            setInput(messages[i].content);
            document.getElementById('query')?.focus();
          }}
        />
      </main>

      <button id="scroll-bottom" aria-label="Scroll to bottom" onClick={() => {
        const el = containerRef.current;
        if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      }}>
        <span className="material-symbols-rounded">arrow_downward</span>
      </button>

      <Composer
        value={input}
        onChange={setInput}
        onSend={() => void send()}
        onStop={() => abortRef.current?.abort()}
        busy={busy}
        model={model || 'zikriyonai-7b'}
        onOpenModel={() => openPanel('model')}
      />

      

    </>
  );
}
