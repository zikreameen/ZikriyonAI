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
  const [imageMode, setImageMode] = useState(false);
  const [incognito, setIncognito] = useState(false);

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

  // guest chats: sirf sessionStorage me (DB kabhi nahi padhta)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = sessionStorage.getItem('zik-guest-messages');
      if (raw && !me?.user) {
        const saved = JSON.parse(raw) as Msg[];
        if (Array.isArray(saved) && saved.length) setMessages(saved);
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  useEffect(() => {
    if (me?.user) return;
    try {
      if (messages.length) sessionStorage.setItem('zik-guest-messages', JSON.stringify(messages));
      else sessionStorage.removeItem('zik-guest-messages');
    } catch {
      /* ignore */
    }
  }, [messages, me]);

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
    function onIncognitoChat() {
      // Sidebar ka 'Incognito chat' button -> naya khaali chat, incognito ON
      abortRef.current?.abort();
      setActiveId(null);
      setMessages([]);
      setIncognito(true);
      toast('Incognito ON — ye chat save nahi hogi', 'info');
    }
    document.addEventListener('zik:incognito-chat', onIncognitoChat);
    return () => {
      window.removeEventListener('zik:open', onOpen);
      document.removeEventListener('zik:new-chat', onNew);
      window.removeEventListener('zik:open-chat', onOpenChat);
      document.removeEventListener('zik:incognito-chat', onIncognitoChat);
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

  function toggleIncognito() {
    if (busy) return;
    setIncognito((v) => {
      const next = !v;
      // incognito on -> naya khaali chat (purani history me kuch nahi jayega)
      if (next) {
        abortRef.current?.abort();
        setActiveId(null);
        setMessages([]);
        toast('Incognito ON — ye chat save nahi hogi', 'info');
      }
      return next;
    });
  }

  async function openConversation(id: string) {
    if (busy) return;
    setIncognito(false);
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
    setMessages([]);
    setConversations([]);
    setActiveId(null);
    try {
      sessionStorage.removeItem('zik-guest-messages');
    } catch {
      /* ignore */
    }
    location.href = '/';
  }

  async function send(text?: string, opts?: { continueId?: string }) {
    const content = (text ?? input).trim();
    if (!content || busy) return;

    const imgMatch = /^\/image\s+(.+)$/i.exec(content);
    if (imageMode || imgMatch) {
      const prompt = imgMatch ? imgMatch[1] : content;
      if (prompt.trim().length >= 2) await sendImage(prompt.trim());
      return;
    }

    setInput('');
    setBusy(true);

    const continueId = opts?.continueId;
    let botId = newId();
    let acc = '';

    if (continueId) {
      // Continue: wahi assistant message aage badhega (naya bubble nahi)
      botId = continueId;
      const prevMsg = messages.find((m) => m.id === continueId);
      acc = prevMsg?.content ?? '';
      setMessages((prev) =>
        prev.map((m) => (m.id === continueId ? { ...m, streaming: true, finishReason: undefined, stopped: false } : m)),
      );
    } else {
      const userMsg: Msg = { id: newId(), role: 'user', content, time: nowTime() };
      setMessages((prev) => [...prev, userMsg, { id: botId, role: 'assistant', content: '', time: nowTime(), streaming: true }]);
    }

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          incognito
            ? {
                incognito: true,
                message: content,
                model: model || undefined,
                history: messages
                  .filter((m) => !m.error && (m.role === 'user' || m.role === 'assistant') && m.content)
                  .map((m) => ({ role: m.role, content: m.content })),
              }
            : {
                conversationId: activeId,
                message: content,
                model: model || undefined,
                projectId: activeId ? undefined : projectId ?? undefined,
                continue: continueId ? true : undefined,
              },
        ),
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
          prev.map((m) =>
            m.id === botId
              ? continueId
                ? { ...m, streaming: false } // continue fail -> purana content waisa hi rahe
                : { ...m, streaming: false, error: true, content: message }
              : m,
          ),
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
            finishReason?: string | null;
          };
          try {
            evt = JSON.parse(payload);
          } catch {
            continue;
          }

          if (evt.type === 'meta' && evt.conversationId) {
            if (!incognito) setActiveId(evt.conversationId);
          } else if (evt.type === 'delta' && evt.text) {
            acc += evt.text;
            setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, content: acc } : m)));
          } else if (evt.type === 'done') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId
                  ? { ...m, streaming: false, credits: evt.credits, finishReason: evt.finishReason ?? undefined }
                  : m,
              ),
            );
            if (typeof evt.balance === 'number') {
              window.dispatchEvent(new CustomEvent('zik:credits', { detail: { balance: evt.balance } }));
            }
            if (typeof evt.guestRemaining === 'number') {
              toast(`Guest messages left today: ${evt.guestRemaining}`, 'info');
            }
            if (!incognito) void loadConversations();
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

  async function sendImage(prompt: string) {
    setInput('');
    setBusy(true);

    const userMsg: Msg = { id: newId(), role: 'user', content: `/image ${prompt}`, time: nowTime() };
    const botId = newId();
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: botId, role: 'assistant', content: '', time: nowTime(), streaming: true, imageLoading: true },
    ]);

    try {
      const res = await fetch('/api/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const d = (await res.json()) as { image?: string; comingSoon?: boolean; message?: string; credits?: number; balance?: number; error?: string };

      if (!res.ok) {
        const msg = d.error ?? 'Image generate nahi hua.';
        setMessages((prev) =>
          prev.map((m) => (m.id === botId ? { ...m, streaming: false, imageLoading: false, error: true, content: msg } : m)),
        );
        toast(msg, 'error');
        return;
      }

      if (d.comingSoon) {
        setMessages((prev) =>
          prev.map((m) => (m.id === botId ? { ...m, streaming: false, imageLoading: false, content: d.message ?? 'Image generation is coming soon.' } : m)),
        );
        return;
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === botId ? { ...m, streaming: false, imageLoading: false, image: d.image, credits: d.credits } : m,
        ),
      );
      if (typeof d.balance === 'number') {
        window.dispatchEvent(new CustomEvent('zik:credits', { detail: { balance: d.balance } }));
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Network error';
      setMessages((prev) =>
        prev.map((m) => (m.id === botId ? { ...m, streaming: false, imageLoading: false, error: true, content: msg } : m)),
      );
      toast(msg, 'error');
    } finally {
      setBusy(false);
    }
  }

  function continueFrom(index: number) {
    if (busy) return;
    const target = messages[index];
    if (!target || target.role !== 'assistant') return;
    void send('Continue from the exact line where you stopped without repeating.', { continueId: target.id });
  }

  function regenerate(index: number) {
    for (let i = index - 1; i >= 0; i--) {
      const prevMsg = messages[i];
      if (prevMsg?.role === 'user') {
        setMessages((prev) => prev.slice(0, index));
        void send(prevMsg.content ?? '');
        return;
      }
    }
  }

  const user = me?.user ?? null;

  return (
    <>
      <main className="container" id="container" ref={containerRef}>
        {incognito && (
          <div className="incognito-banner" role="status">
            <span className="material-symbols-rounded">visibility_off</span>
            <span style={{ flex: 1 }}>
              Incognito chat — ye messages save nahi honge (na history, na Firebase). Tab band karte hi gayab.
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIncognito(false)} title="Incognito band karo">
              Exit
            </button>
          </div>
        )}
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
          onContinue={continueFrom}
          onEdit={(i) => {
            setInput(messages[i]?.content ?? '');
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
        imageMode={imageMode}
        onToggleImage={() => setImageMode((v) => !v)}
        incognito={incognito}
        onToggleIncognito={toggleIncognito}
      />

      

    </>
  );
}
