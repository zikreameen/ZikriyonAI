'use client';

import { useEffect, useRef } from 'react';
import { toast } from '@/lib/ui';

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  busy: boolean;
  model: string;
  onOpenModel: () => void;
  imageMode?: boolean;
  onToggleImage?: () => void;
  incognito?: boolean;
  onToggleIncognito?: () => void;
};

export default function Composer({
  value,
  onChange,
  onSend,
  onStop,
  busy,
  model,
  onOpenModel,
  imageMode = false,
  onToggleImage,
  incognito = false,
  onToggleIncognito,
}: Props) {
  const ta = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(180, el.scrollHeight) + 'px';
  }, [value]);

  useEffect(() => {
    document.body.classList.toggle('bot-responding', busy);
  }, [busy]);

  function voice() {
    const SR =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    if (!SR) {
      toast('Voice input is not supported in this browser', 'warning');
      return;
    }
    type SRType = new () => {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void;
      onerror: () => void;
      start: () => void;
    };
    const rec = new (SR as SRType)();
    rec.lang = navigator.language || 'en-IN';
    rec.interimResults = false;
    rec.onresult = (e) => onChange((value ? value + ' ' : '') + e.results[0][0].transcript);
    rec.onerror = () => toast('Could not capture voice', 'error');
    rec.start();
  }

  return (
    <div className="composer-wrap">
      <div className="floating-actions">
        <button className="fab" id="refresh-btn" title="Refresh chat" onClick={() => window.location.reload()}>
          <span className="material-symbols-rounded">refresh</span>
        </button>
        <button
          className="fab"
          id="new-conversation-btn"
          title="New chat"
          onClick={() => {
            document.dispatchEvent(new CustomEvent('zik:new-chat'));
          }}
        >
          <span className="material-symbols-rounded">add</span>
        </button>
      </div>

      <form
        className="composer"
        id="composer-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSend();
        }}
      >
        <div className="file-previews" id="file-previews" />
        <textarea
          ref={ta}
          id="query"
          rows={1}
          placeholder={imageMode ? 'Describe the image you want…' : 'Ask Zikriyon anything...'}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
        />
        <div className="composer-bar">
          <input id="file-input" type="file" accept="image/*,.pdf,.txt,.csv,.json,.md" multiple hidden />
          <button
            type="button"
            className="tool-btn"
            id="add-file-btn"
            title="Attach file"
            onClick={() => toast('File attachments are not enabled on this deployment yet', 'info')}
          >
            <span className="material-symbols-rounded">attach_file</span>
          </button>
          <button type="button" className="tool-btn" id="voice-btn" title="Voice input" onClick={voice}>
            <span className="material-symbols-rounded">mic</span>
          </button>
          {onToggleImage && (
            <button
              type="button"
              className={`model-pill image-toggle ${imageMode ? 'is-on' : ''}`}
              id="image-mode-btn"
              title={imageMode ? 'Image mode on — click to go back to chat' : 'Generate an image'}
              aria-pressed={imageMode}
              onClick={onToggleImage}
            >
              <span className="material-symbols-rounded">image</span>
              <span>Image</span>
            </button>
          )}
          {onToggleIncognito && (
            <button
              type="button"
              className={`model-pill incognito-toggle ${incognito ? 'is-on' : ''}`}
              id="incognito-mode-btn"
              title={incognito ? 'Incognito ON — ye chat save nahi hogi. Band karne ke liye click karo' : 'Incognito chat — kuch save nahi hoga'}
              aria-pressed={incognito}
              onClick={onToggleIncognito}
            >
              <span className="material-symbols-rounded">visibility_off</span>
              <span>Incognito</span>
            </button>
          )}
          <button type="button" className="model-pill" id="mode-select" onClick={onOpenModel}>
            <span className="material-symbols-rounded">bolt</span>
            <span id="model-label">{model}</span>
          </button>
          <span className="spacer" />
          <span className="char-count" id="char-count">
            {value.length > 0 ? `${value.length}/8000` : ''}
          </span>
          <button type="button" className="send-btn" id="stop-btn" title="Stop" onClick={onStop}>
            <span className="material-symbols-rounded">stop</span>
          </button>
          <button type="submit" className="send-btn" id="send-btn" title="Send">
            <span className="material-symbols-rounded">arrow_upward</span>
          </button>
        </div>
      </form>
    </div>
  );
}
