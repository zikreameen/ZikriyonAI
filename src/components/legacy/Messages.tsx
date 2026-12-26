'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Markdown from './Markdown';
import { formatTime, toast } from '@/lib/ui';
import CopyChip from './CopyChip';

export type Msg = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  time: string;
  credits?: number;
  streaming?: boolean;
  stopped?: boolean;
  error?: boolean;
  image?: string;
  imageLoading?: boolean;
  finishReason?: string;
};

type Props = {
  messages: Msg[];
  onRegenerate?: (index: number) => void;
  onEdit?: (index: number) => void;
  onContinue?: (index: number) => void;
};

/** Reply cut ho gayi? (length limit, timeout/stop, ya khuli ``` fence) */
function isCutOff(m: Msg): boolean {
  if (m.streaming) return false;
  if (m.finishReason === 'length' || m.finishReason === 'timeout') return true;
  if (m.stopped) return true;
  const fences = (m.content.match(/```/g) || []).length;
  return fences % 2 === 1;
}

/** Markdown hata ke plain text — copy aur voice ke liye. */
function plainText(md: string): string {
  return md
    .replace(/```[\w+#-]*\n?/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s*>\s?/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Devanagari -> hi-IN, Arabic -> ur-PK, warna en-IN. */
function detectLang(text: string): string {
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  if (/[\u0600-\u06FF]/.test(text)) return 'ur-PK';
  return 'en-IN';
}

export default function Messages({ messages, onRegenerate, onEdit, onContinue }: Props) {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, 'up' | 'down'>>({});
  const anyStreaming = messages.some((m) => m.streaming);
  const synthRef = useRef<SpeechSynthesis | null>(null);

  // feedback localStorage se restore
  useEffect(() => {
    try {
      const raw = localStorage.getItem('zik-feedback');
      if (raw) setFeedback(JSON.parse(raw) as Record<string, 'up' | 'down'>);
    } catch {
      /* ignore */
    }
  }, []);

  // unmount par speech band
  useEffect(() => {
    return () => {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const speak = useCallback(
    (id: string, text: string) => {
      const synth = window.speechSynthesis;
      if (!synth) {
        toast('Text-to-speech is not supported in this browser', 'warning');
        return;
      }
      synthRef.current = synth;

      if (speakingId === id) {
        synth.cancel();
        setSpeakingId(null);
        return;
      }
      synth.cancel(); // pehle wali speech band
      const u = new SpeechSynthesisUtterance(plainText(text));
      u.lang = detectLang(text);
      u.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
      u.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur));
      synth.speak(u);
      setSpeakingId(id);
    },
    [speakingId],
  );

  const setVote = useCallback((id: string, vote: 'up' | 'down') => {
    setFeedback((prev) => {
      const next = { ...prev, [id]: prev[id] === vote ? ('' as unknown as 'up') : vote };
      if (!next[id]) delete next[id];
      try {
        localStorage.setItem('zik-feedback', JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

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
              <CopyChip text={plainText(m.content ?? '')} label="Copy" copiedLabel="Copied" compact />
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
                  {m.imageLoading ? (
                    <div className="msg-image-shimmer">
                      <span>Image ban rahi hai…</span>
                    </div>
                  ) : null}
                  {m.image ? (
                    <div className="msg-image-wrap">
                      <img className="msg-image" src={m.image} alt="Generated image" />
                      <div className="msg-image-actions">
                        <a className="btn btn-ghost btn-sm" href={m.image} download={`zikriyonai-${m.id}.png`} target="_blank" rel="noopener noreferrer">
                          <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                            download
                          </span>{' '}
                          Download
                        </a>
                      </div>
                    </div>
                  ) : null}
                  {m.content ? (
                    <Markdown>{m.content}</Markdown>
                  ) : !m.image && !m.imageLoading ? (
                    <span className="typing">
                      <i />
                      <i />
                      <i />
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="msg-time">
                {m.time}
                {m.stopped ? ' · stopped' : ''}
                {m.credits !== undefined && m.credits > 0 ? ` · ${m.credits} credits` : ''}
              </div>
              <div className="message-actions">
                <CopyChip text={plainText(m.content ?? '')} label="Copy" copiedLabel="Copied" compact />
                <button
                  className="msg-action-btn act-regen"
                  title="Regenerate"
                  disabled={anyStreaming || m.streaming}
                  style={anyStreaming ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                  onClick={() => onRegenerate?.(i)}
                >
                  <span className="material-symbols-rounded">refresh</span>
                </button>
                <button
                  className={`msg-action-btn act-up ${feedback[m.id] === 'up' ? 'active' : ''}`}
                  title="Good response"
                  aria-pressed={feedback[m.id] === 'up'}
                  onClick={() => setVote(m.id, 'up')}
                >
                  <span className="material-symbols-rounded">thumb_up</span>
                </button>
                <button
                  className={`msg-action-btn act-down ${feedback[m.id] === 'down' ? 'active' : ''}`}
                  title="Bad response"
                  aria-pressed={feedback[m.id] === 'down'}
                  onClick={() => setVote(m.id, 'down')}
                >
                  <span className="material-symbols-rounded">thumb_down</span>
                </button>
                <button
                  className={`msg-action-btn act-speak ${speakingId === m.id ? 'active' : ''}`}
                  title={speakingId === m.id ? 'Stop reading' : 'Read aloud'}
                  aria-pressed={speakingId === m.id}
                  onClick={() => speak(m.id, m.content ?? '')}
                >
                  <span className="material-symbols-rounded">{speakingId === m.id ? 'stop_circle' : 'volume_up'}</span>
                </button>
              </div>
              {isCutOff(m) && onContinue && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm continue-btn"
                  style={{ marginTop: 8, alignSelf: 'flex-start' }}
                  onClick={() => onContinue(i)}
                  title="Reply adhoora lagta hai — yahin se aage likhwao"
                >
                  <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                    play_arrow
                  </span>{' '}
                  Continue generating
                </button>
              )}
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
