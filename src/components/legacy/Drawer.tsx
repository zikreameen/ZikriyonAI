'use client';

import Link from 'next/link';
import { formatRelative } from '@/lib/ui';

export type Conversation = { id: string; title: string; updatedAt: string; messages: number };

type Props = {
  open: boolean;
  onClose: () => void;
  conversations: Conversation[];
  activeId: string | null;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onRename?: (id: string, title: string) => void;
  onNew: () => void;
  user: { email: string; name: string | null; role: string } | null;
  onSignOut: () => void;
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
  onNew,
  user,
  onSignOut,
  onClearAll,
  credits,
  search,
  onSearch,
  onNavigate,
}: Props) {
  const filtered = conversations.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()));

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
                    {onRename && (
                      <button
                        className="msg-action-btn act-rename"
                        title="Rename"
                        style={{ marginLeft: 'auto', width: 26, height: 26 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          const next = window.prompt('Chat ka naya naam:', c.title);
                          if (next && next.trim()) onRename(c.id, next.trim().slice(0, 120));
                        }}
                      >
                        <span className="material-symbols-rounded" style={{ fontSize: 14 }}>
                          edit
                        </span>
                      </button>
                    )}
                    <button
                      className="msg-action-btn act-del"
                      title="Delete"
                      style={{ marginLeft: onRename ? 4 : 'auto', width: 26, height: 26 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(c.id);
                      }}
                    >
                      <span className="material-symbols-rounded" style={{ fontSize: 14 }}>
                        delete
                      </span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="drawer-foot">
          {user && (
            <button className="btn btn-ghost btn-block" id="logout-btn" onClick={onSignOut}>
              <span className="material-symbols-rounded">logout</span> Sign Out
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
    </>
  );
}
