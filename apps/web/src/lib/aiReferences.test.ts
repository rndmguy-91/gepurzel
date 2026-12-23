import { describe, expect, it } from 'vitest';
import type { AiReference, AiResolvedReference, Member } from '@gepurzel/shared';
import { describeReference } from './aiReferences';

const members = [
  { id: 'c', displayName: 'Christoph' },
  { id: 'j', displayName: 'Jannik' },
] as Member[];
const ref = (type: AiReference['type'], action: AiReference['action'], note?: string) =>
  ({ type, id: '1', action, title: 'Sofa', note }) satisfies AiReference;
const describeIt = (r: AiReference, state: object) =>
  describeReference(
    r,
    { id: '1', type: r.type, ...state } as AiResolvedReference,
    members,
    '2026-12-23',
  );

describe('describeReference', () => {
  it('beschreibt Termine mit Tag, Uhrzeit und Ort', () => {
    const event = {
      title: 'Sofa aussuchen',
      startsAt: new Date(2026, 11, 28, 15).toISOString(),
      allDay: false,
      location: 'Bonn',
    };
    expect(describeIt(ref('event', 'updated'), { event })).toEqual({
      available: true,
      action: 'Termin geändert',
      title: 'Sofa aussuchen',
      detail: '28. Dezember · 15:00 Uhr · Bonn',
    });
  });

  it('nennt bei Aufgaben die Zuständigen, aber nicht „alle“', () => {
    const task = { title: 'Stoffmuster', slots: [], dueDate: null, assigneeIds: ['j'] };
    expect(describeIt(ref('task', 'created'), { task }).detail).toBe('Für Jannik');
    expect(describeIt(ref('task', 'created'), { task: { ...task, assigneeIds: [] } }).detail).toBe(
      'Ohne Termin',
    );
  });

  it('zeigt hinzugefügte Artikel an der Liste', () => {
    const list = { id: 'l', name: 'Einkaufsliste', openCount: 9 };
    expect(describeIt(ref('shopping_list', 'updated', 'Milch, Brot'), { list })).toMatchObject({
      action: 'Einkaufsliste ergänzt',
      detail: 'Milch, Brot',
    });
    const item = { name: 'Milch', quantity: '2 l', listId: 'l' };
    expect(describeIt(ref('shopping_item', 'created'), { item, list })).toMatchObject({
      title: 'Milch · 2 l',
      detail: 'Auf „Einkaufsliste“',
    });
  });

  it('behält bei gelöschten Objekten den Namen und meldet sie als nicht verfügbar', () => {
    expect(describeIt(ref('event', 'created'), { event: null })).toMatchObject({
      available: false,
      title: 'Sofa',
    });
  });
});
