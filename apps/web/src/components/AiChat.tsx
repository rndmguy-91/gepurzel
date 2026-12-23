import { memo, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUpIcon,
  CalendarDotsIcon,
  MicrophoneIcon,
  PlusIcon,
  StopIcon,
  WarningIcon,
  XIcon,
} from '@phosphor-icons/react';
import {
  AI_HISTORY_CHARS,
  AI_HISTORY_MAX,
  weekStart,
  type AiAction,
  type AiChatReply,
  type AiReference,
  type AiResolvedReference,
  type CalendarEventDto,
  type MealDraft,
  type ReminderDto,
  type TodoDto,
} from '@gepurzel/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { ApiError } from '../api';
import { useAiChat } from '../data/hooks';
import { parseRichText, type Block } from '../lib/richText';
import { openDraft } from '../meals/draftStore';
import { ReminderSheet } from '../planning/ReminderSheet';
import { TodoSheet } from '../todos/TodoSheet';
import { AiMascot } from './AiMascot';
import { Notice } from './Notice';
import { AiReferences } from './AiReferences';
import { BlaaText } from './BlaaText';
import { ChatShark } from './ChatShark';
import { ListGroup, ListRow } from './List';
import { RichText } from './RichText';
import { Sheet } from './Sheet';
import { uuid } from '../lib/uuid';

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
  /** Text der Nachricht; beim Assistenten leer, bis die Antwort da ist */
  content: string;
  /** Formatierte Antwort; null = der Hai redet noch Blå */
  blocks: Block[] | null;
  /** Wird gerade gesprochen bzw. übersetzt. Danach nie wieder animiert. */
  speaking: boolean;
  /** Nicht geklappte Aktionen; geklappte stehen als Verweis da */
  failed: AiAction[];
  references: AiReference[];
  resolved: AiResolvedReference[];
  /** Vorschlag für den Wochenplan, verbindlich erst nach der Übernahme */
  mealDraft: MealDraft | null;
  receivedAt: number;
  error: boolean;
};

const message = (role: ChatMessage['role'], content: string): ChatMessage => ({
  id: uuid(),
  role,
  content,
  blocks: null,
  speaking: role === 'assistant',
  failed: [],
  references: [],
  resolved: [],
  mealDraft: null,
  receivedAt: 0,
  error: false,
});

/**
 * Eingabe des Assistenten unten im Chat: Text, Spracheingabe und Bilder.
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
  const textInput = useRef<HTMLInputElement>(null);

  // Vorschaubilder wieder freigeben
  useEffect(() => () => attachments.forEach((a) => URL.revokeObjectURL(a.url)), [attachments]);

  // Chat geschlossen, während das Mikrofon läuft: Aufnahme beenden
  useEffect(() => () => recognition.current?.stop(), []);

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
        id: uuid(),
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
    // Bildschirmtastatur schließen: Platz für die Antwort. Mit echter Tastatur weitertippen
    if (window.matchMedia('(pointer: coarse)').matches) textInput.current?.blur();
  }

  return (
    <div className="ai-composer">
      {notice && (
        <div className="ai-notice">
          <Notice tone="warning">{notice}</Notice>
          <button
            type="button"
            className="icon-button compact"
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

      <form className="input-bar" autoComplete="off" onSubmit={onSubmit}>
        <button
          type="button"
          className="icon-button compact"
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
          ref={textInput}
          className="input-bar-text"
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
            className="icon-button compact primary"
            aria-label="Senden"
            disabled={pending}
          >
            <ArrowUpIcon className="icon-sm" weight="bold" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            className={listening ? 'icon-button compact primary' : 'icon-button compact'}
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

/**
 * Eine Antwort: links der Hai, daneben seine Sprechblase. Einzeln gemerkt, damit die Animation
 * der aktuellen Antwort den übrigen Verlauf nicht neu zeichnet.
 */
const AssistantMessage = memo(function AssistantMessage({
  message: m,
  onSpoken,
  onOpen,
  onOpenDraft,
}: {
  message: ChatMessage;
  onSpoken: (id: string) => void;
  onOpen: (resolved: AiResolvedReference) => void;
  onOpenDraft: (draft: MealDraft) => void;
}) {
  /** Gerade erst beantwortet (nicht beim erneuten Öffnen): Verweise weich dazu */
  const [live] = useState(m.speaking);
  const extras = live ? 'chat-extras arriving' : 'chat-extras';
  return (
    <div className="chat-answer">
      <ChatShark speaking={m.speaking} />
      <div className={m.error ? 'chat-bubble assistant error' : 'chat-bubble assistant'}>
        {m.speaking ? (
          <>
            <span className="visually-hidden">Blassistent schreibt</span>
            <div className="speaking" aria-hidden>
              <BlaaText answer={m.blocks} onDone={() => onSpoken(m.id)} />
            </div>
          </>
        ) : (
          <div className="chat-text">
            {m.error && <WarningIcon className="icon-sm" weight="fill" aria-hidden />}
            {m.blocks && <RichText blocks={m.blocks} />}
          </div>
        )}
        {!m.speaking && m.failed.length > 0 && (
          <div className={extras}>
            {m.failed.map((a, i) => (
              <Notice key={i} tone="warning">
                Nicht geklappt: {FAILED[a.tool] ?? 'eine Aktion'}
              </Notice>
            ))}
          </div>
        )}
        {!m.speaking && m.mealDraft && (
          <div className={extras}>
            <ListGroup className="nested">
              <ListRow
                icon={CalendarDotsIcon}
                label={m.mealDraft.days.length === 1 ? 'Vorschlag ansehen' : 'Entwurf ansehen'}
                detail="Prüfen, ändern und übernehmen"
                onClick={() => m.mealDraft && onOpenDraft(m.mealDraft)}
              />
            </ListGroup>
          </div>
        )}
        {!m.speaking && m.references.length > 0 && (
          <div className={extras}>
            <AiReferences
              references={m.references}
              resolved={m.resolved}
              receivedAt={m.receivedAt}
              onOpen={onOpen}
            />
          </div>
        )}
      </div>
    </div>
  );
});

/** Nicht geklappte Aktionen in Worten */
const FAILED: Record<string, string> = {
  create_task: 'Aufgabe anlegen',
  schedule_task: 'Aufgabe einplanen',
  assign_task: 'Aufgabe zuweisen',
  create_event: 'Termin anlegen',
  update_event: 'Termin ändern',
  create_reminder: 'Erinnerung anlegen',
  add_shopping_items: 'Artikel hinzufügen',
  create_recipe: 'Rezept erstellen',
  create_meal_plan_draft: 'Wochenplan entwerfen',
  suggest_meal: 'Gericht vorschlagen',
  add_recipe_to_shopping_list: 'Zutaten auf die Einkaufsliste setzen',
};

/** Aus einer Antwort geöffnetes Objekt, über dem Chat */
type Opened =
  | { type: 'task'; task: TodoDto }
  | { type: 'event'; event: CalendarEventDto }
  | { type: 'reminder'; reminder: ReminderDto };

/** Abstand vom Ende, bis zu dem der Chat beim Wachsen mitscrollt */
const FOLLOW_PX = 40;

/**
 * KI-Chat als Sheet, geöffnet über den runden KI-Button (FloatingNav) auf jeder Seite: eigene
 * Nachrichten rechts, links der Hai mit seiner Antwort, unten die Eingabe. Nach dem Absenden
 * redet er sofort Blå, die Antwort übersetzt es (BlaaText). Schließen (✕ oder nach unten
 * wischen) beendet das Gespräch. Öffnet ein Verweis eine andere Seite (Einkaufsliste), wird der
 * Chat nur ausgeblendet: der KI-Button zeigt ihn danach unverändert wieder.
 */
export function AiChat({
  open,
  onClose,
  context,
}: {
  open: boolean;
  onClose: () => void;
  /** Bereich der App, aus dem gefragt wird (home, planung, haushalt …) */
  context: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [opened, setOpened] = useState<Opened | null>(null);
  const chat = useAiChat();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const listRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  /** Scrollposition, falls der Chat für eine andere Seite ausgeblendet wurde */
  const scrollTop = useRef<number | null>(null);

  // Beim Öffnen: zurück an die alte Stelle. Danach wächst der Verlauf mit der Antwort; wer am
  // Ende steht, bleibt dort, wer hochgescrollt hat, wird nicht gestört. (Kein Layout-Effekt: erst
  // nach dem des Sheets ist der Dialog sichtbar und lässt sich scrollen.)
  useEffect(() => {
    const list = listRef.current;
    const content = contentRef.current;
    if (!open || !list || !content) return;
    if (scrollTop.current !== null) list.scrollTop = scrollTop.current;
    scrollTop.current = null;
    let height = list.scrollHeight;
    const observer = new ResizeObserver(() => {
      const fromEnd = height - list.scrollTop - list.clientHeight;
      const grown = list.scrollHeight > height;
      height = list.scrollHeight;
      if (grown && fromEnd < FOLLOW_PX) list.scrollTop = height;
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [open]);

  // Eigene neue Nachricht: immer ans Ende
  const count = messages.length;
  useEffect(() => {
    const list = listRef.current;
    if (list && count) list.scrollTop = list.scrollHeight;
  }, [count]);

  const refreshReferences = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: ['ai-references'] }),
    [queryClient],
  );
  // Zurück im Chat: Verweise könnten inzwischen geändert oder gelöscht sein
  useEffect(() => {
    if (open) refreshReferences();
  }, [open, refreshReferences]);

  const update = useCallback(
    (id: string, change: Partial<ChatMessage>) =>
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...change } : m))),
    [],
  );
  const onSpoken = useCallback((id: string) => update(id, { speaking: false }), [update]);

  /** Andere Seite öffnen; der Chat bleibt im Hintergrund erhalten */
  const leaveTo = useCallback(
    (path: string) => {
      scrollTop.current = listRef.current?.scrollTop ?? null;
      onClose();
      void navigate(path);
    },
    [navigate, onClose],
  );

  const onOpen = useCallback(
    (r: AiResolvedReference) => {
      if (r.type === 'task' || r.type === 'event' || r.type === 'reminder') {
        // Eine Erinnerung an Termin oder Aufgabe öffnet diese
        const task = r.type === 'event' ? null : r.task;
        const event = r.type === 'task' ? null : r.event;
        if (task) setOpened({ type: 'task', task });
        else if (event) setOpened({ type: 'event', event });
        else if (r.type === 'reminder' && r.reminder) {
          setOpened({ type: 'reminder', reminder: r.reminder });
        }
        return;
      }
      if (r.type === 'recipe' ? !r.recipe : !r.list) return;
      leaveTo(
        r.type === 'recipe'
          ? `/haushalt/rezepte/${r.recipe?.id}`
          : `/haushalt/einkauf/${r.list?.id}`,
      );
    },
    [leaveTo],
  );
  const onOpenDraft = useCallback(
    (draft: MealDraft) => {
      const { id: source, ...rest } = draft;
      if (openDraft({ ...rest, source })) {
        leaveTo(`/haushalt/wochenplan?woche=${weekStart(draft.from)}`);
      }
    },
    [leaveTo],
  );

  function closeOpened() {
    setOpened(null);
    refreshReferences();
  }

  function send(text: string, imageCount: number) {
    const history = messages
      .filter((m) => !m.error && m.content)
      .map((m) => ({ role: m.role, content: m.content.slice(0, AI_HISTORY_CHARS) }))
      .slice(-AI_HISTORY_MAX);
    const answer = message('assistant', '');
    setMessages((list) => [
      // Es spricht immer nur der aktuell antwortende Hai
      ...list.map((m) => (m.speaking ? { ...m, speaking: false } : m)),
      message('user', text),
      answer,
    ]);
    const fail = (content: string, reply?: AiChatReply) =>
      update(answer.id, {
        content,
        blocks: parseRichText(content),
        error: true,
        speaking: false,
        failed: reply?.actions.filter((a) => !a.ok) ?? [],
        references: reply?.references ?? [],
        resolved: reply?.resolved ?? [],
        receivedAt: Date.now(),
      });
    chat.mutate(
      { message: text, context, imageCount, history },
      {
        onSuccess: (reply) => {
          if (reply.status === 'error' || reply.status === 'unavailable') {
            fail(reply.reply, reply);
            return;
          }
          update(answer.id, {
            content: reply.reply,
            blocks: parseRichText(reply.reply),
            failed: reply.actions.filter((a) => !a.ok),
            references: reply.references,
            resolved: reply.resolved,
            mealDraft: reply.mealDraft ?? null,
            receivedAt: Date.now(),
          });
        },
        onError: (error) =>
          fail(error instanceof ApiError ? error.message : 'Ich erreiche den Server gerade nicht.'),
      },
    );
  }

  function close() {
    onClose();
    scrollTop.current = null;
    setMessages([]);
    chat.reset();
  }

  return (
    <>
      <Sheet title="Blassistent" open={open} onClose={close} className="chat-sheet">
        <div ref={listRef} className="chat-messages" aria-live="polite">
          <div ref={contentRef} className="chat-content">
            {messages.length === 0 && (
              <div className="chat-intro">
                <AiMascot />
                <p>
                  Frag etwas oder sag, was du anlegen möchtest: Aufgaben, Termine, Einkäufe,
                  Erinnerungen, Rezepte und den Wochenplan.
                </p>
              </div>
            )}
            {messages.map((m) =>
              m.role === 'user' ? (
                <div key={m.id} className="chat-bubble user">
                  <p>{m.content}</p>
                </div>
              ) : (
                <AssistantMessage
                  key={m.id}
                  message={m}
                  onSpoken={onSpoken}
                  onOpen={onOpen}
                  onOpenDraft={onOpenDraft}
                />
              ),
            )}
          </div>
        </div>
        <AiComposer
          onSend={send}
          pending={chat.isPending}
          placeholder={messages.length === 0 ? 'Palaber!?' : 'Antworten …'}
          autoFocus
        />
      </Sheet>

      {/* Geöffnete Verweise liegen über dem Chat; beim Schließen ist er unverändert da */}
      <TodoSheet
        open={opened?.type === 'task' || opened?.type === 'event'}
        todo={opened?.type === 'task' ? opened.task : null}
        event={opened?.type === 'event' ? opened.event : null}
        onClose={closeOpened}
      />
      <ReminderSheet
        open={opened?.type === 'reminder'}
        reminder={opened?.type === 'reminder' ? opened.reminder : null}
        onClose={closeOpened}
      />
    </>
  );
}
