'use client';

import Markdown from './Markdown';
import { copyText, formatTime, toast } from '@/lib/ui';

export type Msg = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  time: string;
  credits?: number;
  streaming?: boolean;
  stopped?: boolean;
  error?: boolean;
};

type Props = {
  messages: Msg[];
  onRegenerate?: (index: number) => void;
  onEdit?: (index: number) => void;
};

export default function Messages({ messages, onRegenerate, onEdit }: Props) {
  return (
    <div className="chats-container" id="chats-container">
      {messages.map((m, i) =>
        m.role === 'user' ? (
          <div className="message user-message" key={m.id}>
            <div className="msg-bubble">
              <div className="msg-content" style={{ whiteSpace: 'pre-wrap' }}>
                {m.content}
              </div>
            </div>
            <div className="msg-time">{m.time}</div>
            <div className="message-actions">
              <button
                className="msg-action-btn act-copy"
                title="Copy"
                onClick={() => copyText(m.content).then(() => toast('Copied to clipboard', 'success')).catch(() => toast('Copy failed', 'error'))}
              >
                <span className="material-symbols-rounded">content_copy</span>
              </button>
              <button className="msg-action-btn act-edit" title="Edit" onClick={() => onEdit?.(i)}>
                <span className="material-symbols-rounded">edit</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="message bot-message" key={m.id}>
            <img className="avatar zikriyon-logo" src="/zikriyon.png" alt="Zikriyon" />
            <div className="bot-wrap">
              <div className="msg-bubble">
                <div className="msg-content">
                  {m.content ? (
                    <Markdown>{m.content}</Markdown>
                  ) : (
                    <span className="typing">
                      <i />
                      <i />
                      <i />
                    </span>
                  )}
                </div>
              </div>
              <div className="msg-time">
                {m.time}
                {m.stopped ? ' · stopped' : ''}
                {m.credits !== undefined && m.credits > 0 ? ` · ${m.credits} credits` : ''}
              </div>
              <div className="message-actions">
                <button
                  className="msg-action-btn act-copy"
                  title="Copy"
                  onClick={() => copyText(m.content).then(() => toast('Copied to clipboard', 'success')).catch(() => toast('Copy failed', 'error'))}
                >
                  <span className="material-symbols-rounded">content_copy</span>
                </button>
                <button className="msg-action-btn act-regen" title="Regenerate" onClick={() => onRegenerate?.(i)}>
                  <span className="material-symbols-rounded">refresh</span>
                </button>
                <button className="msg-action-btn act-up" title="Good response" onClick={(e) => {
                  e.currentTarget.classList.add('active');
                  toast('Thanks for the feedback!', 'success');
                }}>
                  <span className="material-symbols-rounded">thumb_up</span>
                </button>
                <button className="msg-action-btn act-down" title="Bad response" onClick={(e) => {
                  e.currentTarget.classList.add('active');
                  toast('Feedback noted — we\u2019ll improve.', 'info');
                }}>
                  <span className="material-symbols-rounded">thumb_down</span>
                </button>
              </div>
            </div>
          </div>
        ),
      )}
    </div>
  );
}

export function nowTime() {
  return formatTime();
}
