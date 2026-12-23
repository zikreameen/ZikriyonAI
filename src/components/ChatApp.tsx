'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Markdown from './Markdown';

type Me = {
  user: { id: string; email: string; name: string | null; role: string; credits: number } | null;
  guestDailyMessages: number;
  model: string;
};

type Msg = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  credits?: number;
  streaming?: boolean;
  stopped?: boolean;
  error?: boolean;
};

type Conversation = { id: string; title: string; updatedAt: string; messages: number };

const SUGGESTIONS = [
  { title: 'Explain a concept', text: 'Explain quantum entanglement like I am 15, with one everyday analogy.' },
  { title: 'Write code', text: 'Write a TypeScript function that debounces an async function and cancels the previous call.' },
  { title: 'Draft an email', text: 'Draft a polite email to a client asking for a 3-day extension on a project deadline.' },
  { title: 'Study help', text: 'Give me a 7-day revision plan for Class 12 Physics board exams, 2 hours a day.' },
];

let localId = 0;
const nextId = () => `m${Date.now()}-${localId++}`;

export default function ChatApp() {
  const [me, setMe] = useState<Me | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [model, setModel] = useState<string>('');
  const [models, setModels] = useState<{ id: string }[]>([]);
  const [gatewayWarning, setGatewayWarning] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lastCost, setLastCost] = useState<{ credits: number; tokens: number } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const loadMe = useCallback(async () => {
    const res = await fetch('/api/auth/me', { cache: 'no-store' });
    const data = (await res.json()) as Me;
    setMe(data);
    setModel((m) => m || data.model);
  }, []);

  const loadConversations = useCallback(async () => {
    const res = await fetch('/api/conversations', { cache: 'no-store' });
    if (!res.ok) {
      setConversations([]);
      return;
    }
    const data = (await res.json()) as { conversations: Conversation[] };
    setConversations(data.conversations);
  }, []);

  useEffect(() => {
    void loadMe();
    void loadConversations();
    fetch('/api/models', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { models: { id: string }[]; configured: string; gatewayReachable: boolean; warning?: string }) => {
        setModels(d.models);
        setModel((m) => m || d.configured);
        if (!d.gatewayReachable) setGatewayWarning(d.warning ?? 'The AI gateway is not reachable from the server right now.');
      })
      .catch(() => setGatewayWarning('Could not read the model list.'));
  }, [loadMe, loadConversations]);

  useEffect(() => {
    if (messages.length === 0) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(160, ta.scrollHeight)}px`;
  }, [input]);

  async function openConversation(id: string) {
    if (busy) return;
    setActiveId(id);
    setSidebarOpen(false);
    setError(null);
    setMessages([]);
    const res = await fetch(`/api/conversations/${id}`, { cache: 'no-store' });
    if (!res.ok) {
      setError('Could not open that conversation.');
      return;
    }
    const data = (await res.json()) as { messages: { id: string; role: string; content: string; credits: number }[] };
    setMessages(
      data.messages
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m) => ({ id: m.id, role: m.role as 'user' | 'assistant', content: m.content, credits: m.credits })),
    );
  }

  function newChat() {
    abortRef.current?.abort();
    setActiveId(null);
    setMessages([]);
    setError(null);
    setLastCost(null);
    setSidebarOpen(false);
  }

  async function deleteConversation(id: string) {
    const res = await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      setError('Could not delete that chat.');
      return;
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) newChat();
  }

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || busy) return;

    setError(null);
    setInput('');
    setBusy(true);
    setLastCost(null);

    const userMsg: Msg = { id: nextId(), role: 'user', content };
    const botId = nextId();
    setMessages((prev) => [...prev, userMsg, { id: botId, role: 'assistant', content: '', streaming: true }]);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: activeId, message: content, model: model || undefined }),
        signal: ctrl.signal,
      });

      if (!res.ok) {
        let message = `Request failed (${res.status})`;
        try {
          const j = (await res.json()) as { error?: string };
          if (j.error) message = j.error;
        } catch {
          /* non-JSON error */
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === botId ? { ...m, streaming: false, error: true, content: message } : m)),
        );
        setError(message);
        return;
      }

      if (!res.body) {
        setError('The server returned an empty stream.');
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let textSoFar = '';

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
            usage?: { promptTokens: number; completionTokens: number };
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
            textSoFar += evt.text;
            setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, content: textSoFar } : m)));
          } else if (evt.type === 'done') {
            setMessages((prev) =>
              prev.map((m) => (m.id === botId ? { ...m, streaming: false, credits: evt.credits } : m)),
            );
            setLastCost({
              credits: evt.credits ?? 0,
              tokens: (evt.usage?.promptTokens ?? 0) + (evt.usage?.completionTokens ?? 0),
            });
            if (typeof evt.balance === 'number') {
              window.dispatchEvent(new CustomEvent('zik:credits', { detail: { balance: evt.balance } }));
            }
            void loadConversations();
          } else if (evt.type === 'error') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId ? { ...m, streaming: false, error: true, content: evt.message ?? 'Stream failed.' } : m,
              ),
            );
            setError(evt.message ?? 'The stream ended with an error.');
          }
        }
      }

      setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, streaming: false } : m)));
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === 'AbortError';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botId
            ? { ...m, streaming: false, stopped: aborted, content: m.content || (aborted ? 'Stopped.' : 'Network error.') }
            : m,
        ),
      );
      if (!aborted) setError(e instanceof Error ? e.message : 'Network error.');
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  }

  const user = me?.user ?? null;
  const empty = messages.length === 0;

  return (
    <div className="chat-shell">
      <aside className={`chat-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <button className="btn btn-primary btn-block" onClick={newChat}>
          + New chat
        </button>

        {user ? (
          <>
            <div className="tiny" style={{ padding: '2px 4px' }}>
              {conversations.length} saved chat{conversations.length === 1 ? '' : 's'}
            </div>
            <div className="chat-list grow">
              {conversations.map((c) => (
                <div key={c.id} className="row" style={{ gap: 2 }}>
                  <button
                    className={`chat-item ${activeId === c.id ? 'active' : ''}`}
                    onClick={() => void openConversation(c.id)}
                  >
                    <span className="title">{c.title}</span>
                  </button>
                  <button
                    className="icon-btn"
                    style={{ width: 26, height: 26, flex: '0 0 26px', fontSize: '0.7rem' }}
                    title="Delete chat"
                    onClick={() => void deleteConversation(c.id)}
                  >
                    ×
                  </button>
                </div>
              ))}
              {conversations.length === 0 && <div className="tiny" style={{ padding: 6 }}>No chats yet.</div>}
            </div>
          </>
        ) : (
          <div className="card card-pad" style={{ marginTop: 4 }}>
            <div className="h3" style={{ marginBottom: 6 }}>
              Chatting as a guest
            </div>
            <p className="muted" style={{ margin: 0 }}>
              {me?.guestDailyMessages ?? 3} free messages a day, no history saved.{' '}
              <Link href="/signup" style={{ color: 'var(--primary)', fontWeight: 650 }}>
                Create a free account
              </Link>{' '}
              to keep every chat and get welcome credits.
            </p>
          </div>
        )}

        <div className="tiny" style={{ padding: '4px', lineHeight: 1.5 }}>
          Zikriyon AI · ZEAIPC
          <br />
          Founder: Arman Ansari
        </div>
      </aside>

      <section className="chat-main">
        <div className="row between" style={{ padding: '4px 2px 10px' }}>
          <div className="row" style={{ gap: 8 }}>
            <button className="icon-btn" onClick={() => setSidebarOpen((v) => !v)} title="Chat history" aria-label="Chat history">
              ☰
            </button>
            <div>
              <div className="h2" style={{ lineHeight: 1.2 }}>
                {activeId ? conversations.find((c) => c.id === activeId)?.title ?? 'Chat' : 'Zikriyon AI'}
              </div>
              <div className="tiny">
                {user ? `${user.credits.toLocaleString('en-IN')} ZIK Credits` : 'Guest mode'} ·{' '}
                {model || 'loading model…'}
              </div>
            </div>
          </div>
          <button className="model-pill" onClick={() => setModels((m) => m)} title="Model served by your EC2 gateway">
            ⚡ {model || 'model'}
          </button>
        </div>

        {gatewayWarning && (
          <div className="notice notice-warn" style={{ marginBottom: 10 }}>
            <b>AI gateway warning:</b> {gatewayWarning}
          </div>
        )}
        {error && (
          <div className="notice notice-err" style={{ marginBottom: 10 }}>
            {error}
          </div>
        )}

        <div className="messages grow" ref={scrollRef}>
          {empty ? (
            <div style={{ margin: 'auto 0', paddingTop: 24 }}>
              <h1 className="h1" style={{ marginBottom: 6 }}>
                Namaste. <span className="grad-text">What shall we build today?</span>
              </h1>
              <p className="muted" style={{ marginTop: 0, marginBottom: 18, maxWidth: 620 }}>
                Zikriyon AI by ZEAIPC answers in Hindi, Hinglish or English — code, writing, study help and more.
                Every answer is streamed live from your own model server.
              </p>
              <div className="suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s.title} className="suggestion" onClick={() => void send(s.text)}>
                    <b>{s.title}</b>
                    {s.text}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`msg ${m.role === 'user' ? 'msg-user' : ''}`}>
                <div className={`avatar ${m.role === 'user' ? 'avatar-user' : ''}`}>{m.role === 'user' ? 'You' : 'Z'}</div>
                <div>
                  <div className="bubble" style={m.error ? { borderColor: 'rgba(239,68,68,.45)' } : undefined}>
                    {m.role === 'assistant' ? (
                      m.content ? (
                        <Markdown>{m.content}</Markdown>
                      ) : (
                        <span className="typing-dot" />
                      )
                    ) : (
                      <div style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
                    )}
                  </div>
                  {m.role === 'assistant' && !m.streaming && (m.stopped || (user && m.credits !== undefined)) && (
                    <div className="msg-meta">
                      {m.stopped ? 'Stopped' : ''}
                      {m.stopped && user && m.credits !== undefined ? ' · ' : ''}
                      {user && m.credits !== undefined ? `${m.credits} credits` : ''}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="composer-wrap">
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask Zikriyon anything…  (Enter to send, Shift+Enter for a new line)"
              maxLength={8000}
              disabled={busy}
            />
            {busy ? (
              <button type="button" className="send-btn" onClick={stop} title="Stop generating">
                ■
              </button>
            ) : (
              <button type="submit" className="send-btn" disabled={!input.trim()} title="Send">
                ➤
              </button>
            )}
          </form>
          <div className="row between" style={{ marginTop: 6 }}>
            <span className="tiny">
              {user
                ? lastCost
                  ? `Last answer: ${lastCost.credits} credits · ${lastCost.tokens} tokens`
                  : 'Metered in ZIK Credits (1 credit = ₹0.01)'
                : `Guest: ${me?.guestDailyMessages ?? 3} free messages per day`}
            </span>
            <span className="tiny">Zikriyon AI can make mistakes. Check important information.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
