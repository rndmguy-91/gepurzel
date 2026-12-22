import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUpIcon,
  CheckIcon,
  MicrophoneIcon,
  PlusIcon,
  SparkleIcon,
  StopIcon,
  WarningIcon,
  XIcon,
} from '@phosphor-icons/react';
import { AI_HISTORY_MAX, type AiChatReply, type AiHistoryEntry } from '@gepurzel/shared';
import { useAiChat } from '../data/hooks';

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

/**
 * KI-Leiste über der Tab-Leiste: Text, Spracheingabe und Bilder. Die Anfrage verarbeitet der
 * Assistent im Backend (POST /api/ai/chat) und führt dort Aktionen aus. Der kurze Verlauf
 * bleibt nur hier, solange die Antwort offen ist: Schließen beginnt ein neues Gespräch.
 */
export function AiBar({ context }: { context: string }) {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [history, setHistory] = useState<AiHistoryEntry[]>([]);
  const [reply, setReply] = useState<AiChatReply | null>(null);
  const chat = useAiChat();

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

  function removeAttachment(id: string) {
    setAttachments((current) => current.filter((a) => a.id !== id));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (!message) return;
    recognition.current?.stop();
    setNotice(null);
    chat.mutate(
      { message, context, imageCount: attachments.length, history },
      {
        onSuccess: (answer) => {
          setText('');
          setAttachments([]);
          setReply(answer);
          setHistory((current) =>
            [
              ...current,
              { role: 'user' as const, content: message },
              { role: 'assistant' as const, content: answer.reply },
            ].slice(-AI_HISTORY_MAX),
          );
        },
      },
    );
  }

  function close() {
    setNotice(null);
    setReply(null);
    setHistory([]);
    chat.reset();
  }

  const failed = chat.error instanceof Error ? chat.error.message : null;
  const showBox = chat.isPending || reply || failed || notice;

  return (
    <div className="ai-bar">
      {showBox && (
        <div
          className="ai-reply"
          role="status"
          aria-live="polite"
          aria-busy={chat.isPending}
          data-status={chat.isPending ? 'pending' : failed ? 'error' : reply?.status}
        >
          {failed || reply?.status === 'error' ? (
            <WarningIcon className="icon-sm" weight="fill" aria-hidden />
          ) : (
            <SparkleIcon
              className={chat.isPending ? 'icon-sm ai-thinking' : 'icon-sm'}
              weight="fill"
              aria-hidden
            />
          )}
          <div className="ai-reply-body">
            {chat.isPending ? (
              <p>Ich schaue nach und kümmere mich darum …</p>
            ) : (
              <>
                <p>{notice ?? failed ?? reply?.reply}</p>
                {!notice && !failed && reply && reply.actions.length > 0 && (
                  <ul className="ai-actions" aria-label="Ausgeführt">
                    {reply.actions.map((a, i) => (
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
              </>
            )}
          </div>
          {!chat.isPending && (
            <button
              type="button"
              className="ai-icon-button"
              aria-label={history.length ? 'Gespräch beenden' : 'Hinweis schließen'}
              onClick={close}
            >
              <XIcon className="icon-sm" aria-hidden />
            </button>
          )}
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
                onClick={() => removeAttachment(a.id)}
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
          placeholder={
            listening ? 'Ich höre zu …' : history.length ? 'Antworten …' : 'Frag gepurzel …'
          }
          aria-label="Nachricht an die KI"
          enterKeyHint="send"
        />
        {text.trim() ? (
          <button
            type="submit"
            className="ai-icon-button primary"
            aria-label="Senden"
            disabled={chat.isPending}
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
