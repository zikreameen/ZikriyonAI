'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatRelative } from '@/lib/ui';

export type Conversation = { id: string; title: string; updatedAt: string; messages: number; pinned?: boolean; shareToken?: string | null };

type Props = {
  open: boolean;
  onClose: () => void;
  conversations: Conversation[];
  activeId: string | null;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onRename?: (id: string, title: string) => void;
  onShare?: (id: string) => void;
  onRevoke?: (id: string) => void;
  onPin?: (id: string, pinned: boolean) => void;
  onExport?: (id: string, format: 'md' | 'json' | 'txt' | 'print') => void;
  onNew: () => void;
  user: { email: string; name: string | null; role: string } | null;
  onSignOut?: () => void;
  onIncognito?: () => void;
  onClearAll: () => void;
  credits: number | null;
  search: string;
  onSearch: (v: string) => void;
  onNavigate?: (href: string) => void;
};

const NAV = [
  { href: '/projects', icon: 'folder_special', label: 'Projects' },
  { href: '/billing', icon: 'account_balance_wallet', label: 'Wallet & Credits', badge: true },
  { href: '/billing#plans', icon: 'workspace_premium', label: 'Plans' },
  { href: '/billing#orders', icon: 'receipt_long', label: 'Billing Account' },
  { href: '/keys#usage', icon: 'monitoring', label: 'Usage & Limits' },
  { href: '/billing#rewards', icon: 'redeem', label: 'Rewards' },
  { href: '/keys', icon: 'key', label: 'API Keys' },
  { href: '/policies', icon: 'help', label: 'Help & Policies' },
];

export default function Drawer({
  open,
  onClose,
  conversations,
  activeId,
  onOpen,
  onDelete,
  onRename,
  onShare,
  onRevoke,
  onPin,
  onExport,
  onNew,
  user,
  onSignOut,
  onIncognito,
  onClearAll,
  credits,
  search,
  onSearch,
  onNavigate,
}: Props) {
  const filtered = conversations.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()));
  // Menu portal se document.body me khulta hai — history-item ka overflow:hidden use clip nahi kar sakta
  const [menu, setMenu] = useState<{ id: string; top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Menu khulne ke baad asli height measure karke upar flip karo (sabse neeche wala chat bhi delete ho sake)
  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const h = menuRef.current.offsetHeight;
    const maxTop = window.innerHeight - h - 8;
    if (menu.top > maxTop) setMenu((m) => (m ? { ...m, top: Math.max(8, maxTop) } : m));
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [menu]);

  function openMenu(id: string, btn: HTMLElement) {
    const r = btn.getBoundingClientRect();
    const width = 210;
    const left = Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8));
    setMenu({ id, top: r.bottom + 6, left });
  }

  return (
    <>
      <div className={`overlay ${open ? 'active' : ''}`} id="overlay" onClick={onClose} />
      <aside className={`drawer ${open ? 'active' : ''}`} id="sidebar">
        <div className="drawer-head">
          <h2>Chat History</h2>
          <button className="modal-close" id="close-sidebar" onClick={onClose}>
            <span className="material-symbols-rounded">close</span>
          </button>
        </div>
        <div className="drawer-body">
          <div className="zik-nav-title">Account &amp; Billing</div>
          <div className="zik-nav">
            {NAV.map((n) => (
              <button
                key={n.label}
                type="button"
                className="zik-nav-item"
                onClick={() => (onNavigate ? onNavigate(n.href) : onClose())}
              >
                <span className="ni">
                  <span className="material-symbols-rounded">{n.icon}</span>
                </span>
                <span>{n.label}</span>
                {n.badge && <span className="nb">{(credits ?? 0).toLocaleString('en-IN')}</span>}
              </button>
            ))}
            {user?.role === 'ADMIN' && (
              <button type="button" className="zik-nav-item" onClick={() => (onNavigate ? onNavigate('/admin') : onClose())}>
                <span className="ni">
                  <span className="material-symbols-rounded">admin_panel_settings</span>
                </span>
                <span>Owner Panel</span>
              </button>
            )}
          </div>

          <div className="history-toolbar">
            <div className="search-wrap">
              <span className="material-symbols-rounded">search</span>
              <input
                type="text"
                id="history-search"
                placeholder="Search chats..."
                value={search}
                onChange={(e) => onSearch(e.target.value)}
              />
            </div>
            <button
              className="icon-btn"
              id="clear-history-btn"
              title="Clear all"
              style={{ flex: '0 0 42px', height: 42, width: 42 }}
              onClick={onClearAll}
            >
              <span className="material-symbols-rounded" style={{ fontSize: 19 }}>
                delete_sweep
              </span>
            </button>
          </div>

          <div className="history-list" id="history-list">
            {filtered.length === 0 ? (
              <div className="empty-state">
                <span className="material-symbols-rounded">forum</span>
                <p>
                  No conversations yet.
                  <br />
                  Start chatting and your history will appear here.
                </p>
              </div>
            ) : (
              filtered.map((c, idx) => (
                <div
                  key={c.id}
                  className={`history-item ${activeId === c.id ? 'active' : ''}`}
                  data-id={c.id}
                  style={{ animationDelay: Math.min(idx * 30, 300) + 'ms' }}
                  onClick={() => onOpen(c.id)}
                >
                  <div className="history-item-top">
                    <div className="history-item-title">{c.title}</div>
                    <div className="history-item-date">{formatRelative(c.updatedAt)}</div>
                  </div>
                  <div className="history-item-foot">
                    <span className="chip">
                      <span className="material-symbols-rounded">chat_bubble</span>
                      {c.messages}
                    </span>
                    {c.pinned && (
                      <span className="chip" title="Pinned">
                        <span className="material-symbols-rounded" style={{ fontSize: 13 }}>
                          push_pin
                        </span>
                      </span>
                    )}
                    <button
                      className="msg-action-btn act-menu"
                      title="Options"
                      aria-label="Chat options"
                      style={{ marginLeft: 'auto', width: 26, height: 26 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (menu?.id === c.id) setMenu(null);
                        else openMenu(c.id, e.currentTarget);
                      }}
                    >
                      <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                        more_vert
                      </span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="drawer-foot">
          {onIncognito && (
            <button className="btn btn-ghost btn-block" id="incognito-chat-sidebar" onClick={onIncognito} title="Incognito chat — kuch save nahi hoga">
              <span className="material-symbols-rounded">visibility_off</span> Incognito chat
            </button>
          )}
          <button className="btn btn-primary btn-block" id="new-chat-sidebar" style={{ marginTop: 8 }} onClick={onNew}>
            <span className="material-symbols-rounded">add_comment</span> New Chat
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            style={{ marginTop: 8 }}
            onClick={() => (onNavigate ? onNavigate('/policies') : onClose())}
          >
            <span className="material-symbols-rounded">help</span> Help &amp; Policies
          </button>
        </div>
      </aside>

      {menu &&
        (() => {
          const c = conversations.find((x) => x.id === menu.id);
          if (!c) return null;
          return createPortal(
            <>
              <div className="hist-menu-backdrop" onClick={() => setMenu(null)} />
              <div
                ref={menuRef}
                className="hist-menu"
                style={{
                  position: 'fixed',
                  top: menu.top,
                  left: menu.left,
                  right: 'auto',
                  maxHeight: 'calc(100dvh - 16px)',
                  overflowY: 'auto',
                }}
              >
                {onShare && (
                  <button type="button" className="hist-menu-item" onClick={() => { setMenu(null); onShare(c.id); }}>
                    <span className="material-symbols-rounded">link</span> Share chat
                  </button>
                )}
                {onRevoke && c.shareToken && (
                  <button type="button" className="hist-menu-item" onClick={() => { setMenu(null); onRevoke(c.id); }}>
                    <span className="material-symbols-rounded">link_off</span> Revoke link
                  </button>
                )}
                {onPin && (
                  <button type="button" className="hist-menu-item" onClick={() => { setMenu(null); onPin(c.id, !c.pinned); }}>
                    <span className="material-symbols-rounded">{c.pinned ? 'push_pin' : 'keep'}</span>{' '}
                    {c.pinned ? 'Unpin' : 'Pin chat'}
                  </button>
                )}
                {onExport && (
                  <>
                    <div className="hist-menu-label">Export</div>
                    <button type="button" className="hist-menu-item" onClick={() => { setMenu(null); onExport(c.id, 'md'); }}>
                      <span className="material-symbols-rounded">description</span> Markdown (.md)
                    </button>
                    <button type="button" className="hist-menu-item" onClick={() => { setMenu(null); onExport(c.id, 'json'); }}>
                      <span className="material-symbols-rounded">data_object</span> JSON (.json)
                    </button>
                    <button type="button" className="hist-menu-item" onClick={() => { setMenu(null); onExport(c.id, 'txt'); }}>
                      <span className="material-symbols-rounded">article</span> Plain text (.txt)
                    </button>
                    <button type="button" className="hist-menu-item" onClick={() => { setMenu(null); onExport(c.id, 'print'); }}>
                      <span className="material-symbols-rounded">print</span> Print / Save PDF
                    </button>
                  </>
                )}
                {onRename && (
                  <button
                    type="button"
                    className="hist-menu-item"
                    onClick={() => {
                      setMenu(null);
                      const next = window.prompt('Chat ka naya naam:', c.title);
                      if (next && next.trim()) onRename(c.id, next.trim().slice(0, 120));
                    }}
                  >
                    <span className="material-symbols-rounded">edit</span> Rename
                  </button>
                )}
                <button type="button" className="hist-menu-item is-danger" onClick={() => { setMenu(null); onDelete(c.id); }}>
                  <span className="material-symbols-rounded">delete</span> Delete
                </button>
              </div>
            </>,
            document.body,
          );
        })()}
    </>
  );
}
