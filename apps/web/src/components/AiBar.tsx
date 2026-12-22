import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUpIcon,
  MicrophoneIcon,
  PlusIcon,
  SparkleIcon,
  StopIcon,
  XIcon,
} from '@phosphor-icons/react';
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
 * KI-Leiste über der Tab-Leiste: Text, Spracheingabe und Bilder.
 * Die Befehle verarbeitet später die KI im Backend (POST /api/ai/chat).
 */
export function AiBar({ context }: { context: string }) {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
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
    chat.mutate(
      { message, context, imageCount: attachments.length },
      {
        onSuccess: () => {
          setText('');
          setAttachments([]);
        },
      },
    );
  }

  const reply = chat.data?.reply ?? (chat.error instanceof Error ? chat.error.message : null);

  return (
    <div className="ai-bar">
      {(reply || notice) && (
        <div className="ai-reply" role="status">
          <SparkleIcon className="icon-sm" weight="fill" aria-hidden />
          <p>{notice ?? reply}</p>
          <button
            type="button"
            className="ai-icon-button"
            aria-label="Hinweis schließen"
            onClick={() => {
              setNotice(null);
              chat.reset();
            }}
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
          placeholder={listening ? 'Ich höre zu …' : 'Frag gepurzel …'}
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
