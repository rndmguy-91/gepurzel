/**
 * Kleines Markdown für Antworten der KI: Absätze, Listen, fett, kursiv, Code. In Wörter
 * zerlegt, damit eine Antwort Wort für Wort erscheinen kann. HTML gibt es nicht, und Links
 * werden zu reinem Text: Verweise baut nur die App selbst (siehe AiReferences).
 */
export type Segment = { text: string; bold?: boolean; italic?: boolean; code?: boolean };
export type Word = { segments: Segment[]; /** beginnt eine neue Zeile */ newline?: boolean };
export type Block = {
  kind: 'text' | 'item';
  /** z. B. „1.“ oder „–“ */ marker?: string;
  words: Word[];
};

const ITEM = /^\s*(?:([-*–•])|(\d+[.)]))\s+(.*)$/;
const HEADING = /^\s*#{1,6}\s+(.*)$/;
const INLINE =
  /\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`|\[([^\]]+)\]\([^)]*\)|(?<![\w*])\*(?!\s)([^*]+?)\*(?![\w*])|(?<!\w)_(?!\s)([^_]+?)_(?!\w)/g;

function inline(text: string, style: Omit<Segment, 'text'> = {}): Segment[] {
  const result: Segment[] = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) result.push({ ...style, text: text.slice(at, m.index) });
    const bold = m[1] ?? m[2];
    const italic = m[5] ?? m[6];
    if (bold !== undefined) result.push(...inline(bold, { ...style, bold: true }));
    else if (m[3] !== undefined) result.push({ ...style, code: true, text: m[3] });
    else if (m[4] !== undefined) result.push(...inline(m[4], style));
    else if (italic !== undefined) result.push(...inline(italic, { ...style, italic: true }));
    at = m.index + m[0].length;
  }
  if (at < text.length) result.push({ ...style, text: text.slice(at) });
  return result;
}

/** Eine Zeile in Wörter; ein Wort kann mehrere Auszeichnungen haben („**Bonn**,“) */
function words(line: string, style?: Omit<Segment, 'text'>): Word[] {
  const result: Word[] = [];
  let current: Segment[] = [];
  const flush = () => {
    if (current.length) result.push({ segments: current });
    current = [];
  };
  for (const segment of inline(line, style)) {
    segment.text.split(/(\s+)/).forEach((part) => {
      if (part === '') return;
      if (/^\s+$/.test(part)) flush();
      else current.push({ ...segment, text: part });
    });
  }
  flush();
  return result;
}

export function parseRichText(text: string): Block[] {
  const blocks: Block[] = [];
  let open: Block | null = null;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (line.trim() === '') {
      open = null;
      continue;
    }
    const item = ITEM.exec(line);
    if (item) {
      open = { kind: 'item', marker: item[2] ?? '–', words: words(item[3]!) };
      blocks.push(open);
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ kind: 'text', words: words(heading[1]!, { bold: true }) });
      open = null;
      continue;
    }
    const next = words(line);
    if (open && next[0]) {
      next[0].newline = true;
      open.words.push(...next);
    } else {
      open = { kind: 'text', words: next };
      blocks.push(open);
    }
  }
  return blocks.filter((b) => b.words.length > 0);
}

export const countWords = (blocks: Block[]) => blocks.reduce((n, b) => n + b.words.length, 0);
