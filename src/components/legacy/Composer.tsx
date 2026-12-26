'use client';

import { useEffect, useRef, useState } from 'react';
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
  const [toolsOpen, setToolsOpen] = useState(false);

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

  // "zikriyonai-7b" jaise lambe naam ko chhota karo taaki send/stop arrow ki jagah bache
  const shortModel = model.replace(/^zikriyonai[-_ ]?/i, '') || model;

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
          <div className="composer-tools">
            <button
              type="button"
              className={`tool-btn ${toolsOpen ? 'is-open' : ''}`}
              id="composer-tools-btn"
              title="Tools"
              aria-label="Tools"
              aria-expanded={toolsOpen}
              onClick={() => setToolsOpen((v) => !v)}
            >
              <span className="material-symbols-rounded">add</span>
            </button>
            {toolsOpen && (
              <>
                <div className="composer-tools-backdrop" onClick={() => setToolsOpen(false)} />
                <div className="composer-tools-menu" role="menu">
                  {onToggleImage && (
                    <button
                      type="button"
                      className="composer-tool-item"
                      role="menuitem"
                      onClick={() => {
                        setToolsOpen(false);
                        onToggleImage();
                      }}
                    >
                      <span className="material-symbols-rounded">image</span>
                      <span>
                        <b>Generate image</b>
                        <small>{imageMode ? 'On — click to turn off' : 'Prompt se image banao'}</small>
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="composer-tool-item"
                    role="menuitem"
                    onClick={() => {
                      setToolsOpen(false);
                      toast('File attachments are not enabled on this deployment yet', 'info');
                    }}
                  >
                    <span className="material-symbols-rounded">attach_file</span>
                    <span>
                      <b>Attach file</b>
                      <small>Coming soon</small>
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
          <button type="button" className="tool-btn" id="voice-btn" title="Voice input" onClick={voice}>
            <span className="material-symbols-rounded">mic</span>
          </button>
          {imageMode && onToggleImage && (
            <button
              type="button"
              className="model-pill image-toggle is-on"
              id="image-mode-btn"
              title="Image mode ON — click to go back to chat"
              aria-pressed
              onClick={onToggleImage}
            >
              <span className="material-symbols-rounded">image</span>
            </button>
          )}
          <button type="button" className="model-pill compact" id="mode-select" onClick={onOpenModel} title={model}>
            <span className="material-symbols-rounded">bolt</span>
            <span id="model-label">{shortModel}</span>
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
