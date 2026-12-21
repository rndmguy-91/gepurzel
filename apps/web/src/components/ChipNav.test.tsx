import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ForkKnifeIcon } from '@phosphor-icons/react';
import { ChipNav, type ChipNode } from './ChipNav';

const items: ChipNode[] = [
  { value: 'rezepte', label: 'Rezepte' },
  {
    value: 'einkauf',
    label: 'Einkauf',
    children: [
      { value: 'woche', label: 'Wocheneinkauf' },
      { value: 'party', label: 'Party' },
    ],
  },
];

const render = (path: string[]) =>
  renderToStaticMarkup(
    <ChipNav
      label="Bereiche"
      home={{ icon: ForkKnifeIcon, label: 'Essen' }}
      items={items}
      path={path}
      onNavigate={() => undefined}
    />,
  );

describe('ChipNav', () => {
  it('zeigt auf der obersten Ebene das Bereichs-Icon und alle Bereiche, ohne Zurück', () => {
    const html = render([]);
    expect(html).toContain('chip-home');
    expect(html).not.toContain('Zurück');
    expect(html).toContain('Rezepte');
    expect(html).toContain('Einkauf');
  });

  it('zeigt nach der Auswahl Zurück, den gewählten Bereich und dessen Unterbereiche', () => {
    const html = render(['einkauf']);
    expect(html).not.toContain('chip-home');
    expect(html).toContain('Zurück');
    expect(html).toContain('chip selected');
    expect(html).toContain('Wocheneinkauf');
    expect(html).not.toContain('Rezepte');
  });
});
