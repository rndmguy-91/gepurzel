import { Fragment, type ReactNode } from 'react';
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
 * Formatierter Text, auf Wunsch nur die ersten `shown` Wörter. `tail` steht direkt hinter dem
 * letzten sichtbaren Wort (die noch nicht übersetzte Blå-Sprache).
 */
export function RichText({
  blocks,
  shown = Infinity,
  tail,
}: {
  blocks: Block[];
  shown?: number;
  tail?: ReactNode;
}) {
  const visible = blocks.flatMap((block, index) => {
    const start = countWords(blocks.slice(0, index));
    return shown > start ? [{ block, index, words: block.words.slice(0, shown - start) }] : [];
  });
  if (visible.length === 0) return <p>{tail}</p>;
  return visible.map(({ block, index, words }, i) => {
    const content = (
      <>
        {words.map((word, w) => (
          <Fragment key={w}>
            {word.newline ? <br /> : w > 0 && ' '}
            <span className="chat-word">
              <WordView word={word} />
            </span>
          </Fragment>
        ))}
        {i === visible.length - 1 && tail && <> {tail}</>}
      </>
    );
    return block.kind === 'item' ? (
      <div key={index} className="chat-item" role="listitem">
        <span>{block.marker}</span>
        <p>{content}</p>
      </div>
    ) : (
      <p key={index}>{content}</p>
    );
  });
}
