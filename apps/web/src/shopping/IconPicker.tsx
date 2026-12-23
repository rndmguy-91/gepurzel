import { useMemo, useState } from 'react';
import { iconGroups, searchIcons, type CatalogIndex, type IconChoice } from '@gepurzel/shared';
import { EmptyState } from '../components/EmptyState';
import { Field } from '../components/Field';
import { ListGroup } from '../components/List';
import { Section } from '../components/Section';
import { Sheet } from '../components/Sheet';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import { ArticleIcon } from './ArticleIcon';

/** Icon für einen selbst eingetragenen Artikel aussuchen; gilt im Haushalt auch künftig. */
export function IconPicker({
  name,
  current,
  catalog,
  open,
  onPick,
  onClose,
}: {
  name: string;
  current: string | null;
  catalog: CatalogIndex;
  open: boolean;
  onPick: (icon: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet title={`Icon für ${name}`} open={open} onClose={onClose}>
      <IconChoices current={current} catalog={catalog} onPick={onPick} />
    </Sheet>
  );
}

function IconChoices({
  current,
  catalog,
  onPick,
}: {
  current: string | null;
  catalog: CatalogIndex;
  onPick: (icon: string) => void;
}) {
  const [text, setText] = useState('');
  const found = useMemo(() => searchIcons(text, catalog), [text, catalog]);

  const grid = (choices: IconChoice[], label: string) => (
    <div className="card choice-grid icon-grid" role="group" aria-label={label}>
      {choices.map((choice) => (
        <button
          key={choice.icon}
          type="button"
          className={choice.icon === current ? 'choice icon-choice chosen' : 'choice icon-choice'}
          aria-pressed={choice.icon === current}
          aria-label={choice.name}
          title={choice.name}
          onClick={() => onPick(choice.icon)}
        >
          <ArticleIcon name={choice.name} icon={choice.icon} />
        </button>
      ))}
    </div>
  );

  return (
    <div className="page-content">
      <ListGroup>
        <Field
          label="Suchen"
          placeholder="z. B. Flasche, Werkzeug, Geschenk"
          value={text}
          onChange={(e) => setText(e.target.value)}
          enterKeyHint="search"
        />
      </ListGroup>
      {found.length === 0 ? (
        <EmptyState icon={MagnifyingGlassIcon} title="Kein passendes Icon">
          Versuch es mit einem allgemeineren Begriff.
        </EmptyState>
      ) : text.trim() ? (
        grid(found, 'Gefundene Icons')
      ) : (
        Object.entries(iconGroups).map(([group, label]) => (
          <Section key={group} title={label}>
            {grid(
              found.filter((c) => c.group === group),
              label,
            )}
          </Section>
        ))
      )}
    </div>
  );
}
