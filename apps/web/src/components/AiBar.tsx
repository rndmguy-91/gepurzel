import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUpIcon,
  CheckIcon,
  MicrophoneIcon,
  PlusIcon,
  StopIcon,
  WarningIcon,
  XIcon,
} from '@phosphor-icons/react';
import { AI_HISTORY_MAX, type AiAction } from '@gepurzel/shared';
import { useAiChat } from '../data/hooks';
import { Sheet } from './Sheet';

type Attachment = { id: string; url: string; name: string };

/* Web Speech API: in Safari und Chrome verfügbar, nicht in jedem Browser typisiert */
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function speechRecognition(): SpeechRecognitionCtor | undefined {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** Eine Nachricht im Chat */
type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: AiAction[];
  error?: boolean;
};

/**
 * Eingabe des Assistenten: Text, Spracheingabe und Bilder. Wird in der schwebenden Leiste
 * und unten im Chat genutzt.
 */
function AiComposer({
  onSend,
  pending,
  placeholder,
  autoFocus,
}: {
  onSend: (message: string, imageCount: number) => void;
  pending: boolean;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Vorschaubilder wieder freigeben
  useEffect(() => () => attachments.forEach((a) => URL.revokeObjectURL(a.url)), [attachments]);

  function toggleListening() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Recognition = speechRecognition();
    if (!Recognition || !window.isSecureContext) {
      setNotice(
        window.isSecureContext
          ? 'Spracheingabe wird von diesem Browser nicht unterstützt.'
          : 'Spracheingabe braucht eine sichere Verbindung (HTTPS). Auf dem Server funktioniert sie.',
      );
      return;
    }
    const rec = new Recognition();
    rec.lang = 'de-DE';
    rec.interimResults = true;
    rec.continuous = false;
    const before = text ? `${text} ` : '';
    rec.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? '')
        .join('');
      setText(before + transcript);
    };
    rec.onerror = (event) => {
      if (event.error === 'not-allowed') setNotice('Bitte den Mikrofonzugriff erlauben.');
    };
    rec.onend = () => setListening(false);
    recognition.current = rec;
    setNotice(null);
    setListening(true);
    rec.start();
  }

  function addFiles(files: FileList | null) {
    if (!files) return;
    const added = Array.from(files)
      .filter((file) => file.type.startsWith('image/'))
      .map((file) => ({
        id: crypto.randomUUID(),
        url: URL.createObjectURL(file),
        name: file.name,
      }));
    setAttachments((current) => [...current, ...added].slice(0, 10));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (!message || pending) return;
    recognition.current?.stop();
    onSend(message, attachments.length);
    setText('');
    setAttachments([]);
    setNotice(null);
  }

  return (
    <div className="ai-composer">
      {notice && (
        <div className="ai-reply" role="status">
          <WarningIcon className="icon-sm" weight="fill" aria-hidden />
          <p>{notice}</p>
          <button
            type="button"
            className="ai-icon-button"
            aria-label="Hinweis schließen"
            onClick={() => setNotice(null)}
          >
            <XIcon className="icon-sm" aria-hidden />
          </button>
        </div>
      )}

      {attachments.length > 0 && (
        <ul className="ai-attachments" aria-label="Angehängte Bilder">
          {attachments.map((a) => (
            <li key={a.id}>
              <img src={a.url} alt={a.name} />
              <button
                type="button"
                aria-label={`${a.name} entfernen`}
                onClick={() => setAttachments((list) => list.filter((x) => x.id !== a.id))}
              >
                <XIcon aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className="ai-input" autoComplete="off" onSubmit={onSubmit}>
        <button
          type="button"
          className="ai-icon-button"
          aria-label="Bild hinzufügen"
          onClick={() => fileInput.current?.click()}
        >
          <PlusIcon className="icon-md" aria-hidden />
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          className="ai-text"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={listening ? 'Ich höre zu …' : placeholder}
          aria-label="Nachricht an die KI"
          enterKeyHint="send"
          data-autofocus={autoFocus ? true : undefined}
        />
        {text.trim() ? (
          <button
            type="submit"
            className="ai-icon-button primary"
            aria-label="Senden"
            disabled={pending}
          >
            <ArrowUpIcon className="icon-sm" weight="bold" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            className={listening ? 'ai-icon-button primary' : 'ai-icon-button'}
            aria-label={listening ? 'Spracheingabe beenden' : 'Spracheingabe starten'}
            aria-pressed={listening}
            onClick={toggleListening}
          >
            {listening ? (
              <StopIcon className="icon-sm" weight="fill" aria-hidden />
            ) : (
              <MicrophoneIcon className="icon-md" aria-hidden />
            )}
          </button>
        )}
      </form>
    </div>
  );
}

/** Eine Antwort des Assistenten samt ausgeführter Aktionen */
function AssistantBubble({ message }: { message: ChatMessage }) {
  return (
    <div className={message.error ? 'chat-bubble assistant error' : 'chat-bubble assistant'}>
      {message.error && <WarningIcon className="icon-sm" weight="fill" aria-hidden />}
      <p>{message.content}</p>
      {message.actions && message.actions.length > 0 && (
        <ul className="ai-actions" aria-label="Ausgeführt">
          {message.actions.map((a, i) => (
            <li key={i} data-ok={a.ok}>
              {a.ok ? (
                <CheckIcon className="icon-sm" weight="bold" aria-hidden />
              ) : (
                <XIcon className="icon-sm" weight="bold" aria-hidden />
              )}
              <span>{a.ok ? a.label : `Nicht geklappt: ${a.label}`}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * KI-Leiste über der Tab-Leiste. Die erste Nachricht öffnet den Chat als Sheet: eigene
 * Nachrichten rechts, Antworten links, unten die Eingabe für Folgefragen. Schließen (✕ oder
 * nach unten wischen) beendet das Gespräch; der Verlauf bleibt nur bis dahin in der App.
 */
export function AiBar({ context }: { context: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [open, setOpen] = useState(false);
  const chat = useAiChat();
  const listRef = useRef<HTMLDivElement>(null);

  // Neue Nachricht: ans Ende scrollen
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
  }, [messages, chat.isPending]);

  function send(message: string, imageCount: number) {
    const history = messages
      .filter((m) => !m.error)
      .map((m) => ({ role: m.role, content: m.content }))
      .slice(-AI_HISTORY_MAX);
    setMessages((list) => [...list, { id: crypto.randomUUID(), role: 'user', content: message }]);
    setOpen(true);
    chat.mutate(
      { message, context, imageCount, history },
      {
        onSuccess: (reply) =>
          setMessages((list) => [
            ...list,
            {
              id: crypto.randomUUID(),
              role: 'assistant',
              content: reply.reply,
              actions: reply.actions,
              error: reply.status === 'error' || reply.status === 'unavailable',
            },
          ]),
        onError: (error) =>
          setMessages((list) => [
            ...list,
            {
              id: crypto.randomUUID(),
              role: 'assistant',
              content: error instanceof Error ? error.message : 'Das hat nicht geklappt.',
              error: true,
            },
          ]),
      },
    );
  }

  function close() {
    setOpen(false);
    setMessages([]);
    chat.reset();
  }

  return (
    <>
      {!open && (
        <div className="ai-bar">
          <AiComposer onSend={send} pending={chat.isPending} placeholder="Frag gepurzel …" />
        </div>
      )}

      <Sheet title="Assistent" open={open} onClose={close} className="chat-sheet">
        <div ref={listRef} className="chat-messages" aria-live="polite">
          {messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="chat-bubble user">
                <p>{m.content}</p>
              </div>
            ) : (
              <AssistantBubble key={m.id} message={m} />
            ),
          )}
          {chat.isPending && (
            <div className="chat-bubble assistant pending" aria-label="Assistent schreibt">
              <span className="chat-dots" aria-hidden>
                <span />
                <span />
                <span />
              </span>
            </div>
          )}
        </div>
        <AiComposer onSend={send} pending={chat.isPending} placeholder="Antworten …" />
      </Sheet>
    </>
  );
}
