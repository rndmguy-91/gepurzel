import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { countWords, type Block, type Word } from '../lib/richText';

function WordView({ word }: { word: Word }) {
  return word.segments.map((s, i) => {
    let node: ReactNode = s.text;
    if (s.code) node = <code>{node}</code>;
    if (s.italic) node = <em>{node}</em>;
    if (s.bold) node = <strong>{node}</strong>;
    return <Fragment key={i}>{node}</Fragment>;
  });
}

/**
 * Formatierter Text. Mit `wordDelay` erscheint jedes Wort einzeln, nach so vielen ms
 * (Einblenden: `.chat-translation` in chat.css).
 */
export function RichText({
  blocks,
  wordDelay,
}: {
  blocks: Block[];
  wordDelay?: (index: number) => number;
}) {
  const delay = (index: number) =>
    wordDelay && ({ '--word-delay': `${Math.round(wordDelay(index))}ms` } as CSSProperties);
  return blocks.map((block, index) => {
    const start = countWords(blocks.slice(0, index));
    const content = block.words.map((word, w) => (
      <Fragment key={w}>
        {word.newline ? <br /> : w > 0 && ' '}
        <span className="chat-word" style={delay(start + w)}>
          <WordView word={word} />
        </span>
      </Fragment>
    ));
    return block.kind === 'item' ? (
      <div key={index} className="chat-item" role="listitem">
        <span className="chat-word" style={delay(start)}>
          {block.marker}
        </span>
        <p>{content}</p>
      </div>
    ) : (
      <p key={index}>{content}</p>
    );
  });
}
