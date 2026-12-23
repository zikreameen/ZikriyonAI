'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from '@/lib/ui';

type Project = { id: string; name: string; emoji: string; chats: number; updatedAt: string };
type Chat = { id: string; title: string; messages: number; updatedAt: string };

export default function ProjectsPanel() {
  const router = useRouter();
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);

  const load = useCallback(async () => {
    const me = await fetch('/api/auth/me', { cache: 'no-store' }).then((r) => r.json());
    if (!me.user) {
      setAuthed(false);
      return;
    }
    setAuthed(true);
    const res = await fetch('/api/projects', { cache: 'no-store' });
    if (res.ok) setProjects(((await res.json()) as { projects: Project[] }).projects);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(d.error ?? 'Project ban nahi paya', 'error');
        return;
      }
      setName('');
      toast('Project ban gaya', 'success');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function openProject(id: string) {
    setOpenId(id);
    const res = await fetch(`/api/projects/${id}`, { cache: 'no-store' });
    if (res.ok) setChats(((await res.json()) as { chats: Chat[] }).chats);
  }

  async function remove(id: string) {
    if (!confirm('Project delete karein? Chats delete nahi honge, sirf project se hat jayenge.')) return;
    const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      toast('Delete fail hua', 'error');
      return;
    }
    if (openId === id) setOpenId(null);
    toast('Project delete ho gaya', 'success');
    await load();
  }

  if (authed === false) {
    return (
      <main className="container" id="container">
        <div className="zik-center">
          <div className="zik-sheet-ico">
            <span className="material-symbols-rounded">folder_special</span>
          </div>
          <h3>Projects</h3>
          <p>Projects me apne chats ko kaam ke hisaab se group karo.</p>
        </div>
        <button className="btn btn-primary btn-block" onClick={() => router.push('/login')}>
          <span className="material-symbols-rounded">login</span> Sign in
        </button>
      </main>
    );
  }

  return (
    <main className="container" id="container">
      <div className="zik-hero">
        <small>Projects</small>
        <div className="big" style={{ fontSize: '1.5rem' }}>
          Chats ko kaam ke hisaab se group karo
        </div>
        <small style={{ textTransform: 'none', letterSpacing: 0 }}>
          Jaise Claude/ChatGPT me — ek project, uske saare chats.
        </small>
      </div>

      <form className="zik-inline" style={{ marginTop: 12 }} onSubmit={create}>
        <input
          className="input"
          placeholder="Naya project ka naam (e.g. Website, Physics notes)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
        />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          <span className="material-symbols-rounded">create_new_folder</span> Create
        </button>
      </form>

      <div className="zik-h">Your projects</div>
      <div className="zik-list">
        {projects.length === 0 ? (
          <div className="zik-empty">
            <span className="material-symbols-rounded">folder_off</span>
            <p>Abhi koi project nahi. Upar se banao.</p>
          </div>
        ) : (
          projects.map((p) => (
            <div key={p.id}>
              <div className="zik-item">
                <div className="ic">
                  <span className="material-symbols-rounded">folder</span>
                </div>
                <div className="meta">
                  <b>{p.name}</b>
                  <small>
                    {p.chats} chat{p.chats === 1 ? '' : 's'} · {new Date(p.updatedAt).toLocaleDateString('en-IN')}
                  </small>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn btn-ghost" style={{ padding: '7px 11px', fontSize: '.72rem' }} onClick={() => void openProject(p.id)}>
                    Open
                  </button>
                  <button className="btn btn-danger" style={{ padding: '7px 11px', fontSize: '.72rem' }} onClick={() => void remove(p.id)}>
                    Delete
                  </button>
                </div>
              </div>

              {openId === p.id && (
                <div style={{ margin: '6px 0 10px 14px', paddingLeft: 12, borderLeft: '2px solid var(--border)' }}>
                  <button
                    className="btn btn-primary btn-sm"
                    style={{ marginBottom: 8 }}
                    onClick={() => router.push(`/?project=${p.id}`)}
                  >
                    <span className="material-symbols-rounded">add_comment</span> New chat in this project
                  </button>
                  {chats.length === 0 ? (
                    <p className="tiny" style={{ margin: 0 }}>
                      Is project me abhi koi chat nahi.
                    </p>
                  ) : (
                    chats.map((c) => (
                      <button
                        key={c.id}
                        className="chat-item"
                        style={{ width: '100%' }}
                        onClick={() => router.push(`/?c=${c.id}`)}
                      >
                        <span className="title">{c.title}</span>
                        <span className="tiny">{c.messages}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </main>
  );
}
