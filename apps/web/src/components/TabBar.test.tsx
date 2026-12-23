import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { FloatingNav, TABS } from './TabBar';

const render = (path: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <FloatingNav onOpenAi={() => undefined} />
    </MemoryRouter>,
  );

const activeTabs = (html: string) =>
  (html.match(/<a [^>]*>/g) ?? [])
    .filter((tag) => tag.includes('aria-current="page"'))
    .map((tag) => /aria-label="([^"]+)"/.exec(tag)?.[1]);

describe('FloatingNav', () => {
  it.each([
    ['/', 'Heute'],
    ['/planung/kalender', 'Planung'],
    ['/haushalt/einkauf/party', 'Haushalt'],
    ['/einstellungen/profil', 'Einstellungen'],
  ])('markiert auf %s nur „%s“ als aktiv', (path, label) => {
    expect(activeTabs(render(path))).toEqual([label]);
  });

  it('benennt alle Tabs und den KI-Button, auch wenn nur das Icon zu sehen ist', () => {
    const html = render('/');
    for (const { label } of TABS) expect(html).toContain(`aria-label="${label}"`);
    expect(html).toContain('aria-label="Blassistent öffnen"');
  });
});
