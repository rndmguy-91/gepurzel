import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react';
import type { Me, Member } from '@gepurzel/shared';
import { api } from '../api';
import { DayView, type CalendarColumn } from '../calendar/DayView';
import type { CalendarEvent } from '../calendar/layout';
import { PageHeader } from '../components/PageHeader';

const dayLabel = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * Beispieltermine, nur in der lokalen Entwicklung, bis es Termine im Backend gibt.
 * In der gebauten App (Produktion) ist der Kalender leer.
 */
function sampleEvents(day: Date, columns: CalendarColumn[]): CalendarEvent[] {
  if (!import.meta.env.DEV || columns.length === 0) return [];
  const at = (hour: number, minute = 0) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
  const [first, second] = columns;
  const everyone = columns.map((c) => c.id);
  return [
    { id: 's1', title: 'Zahnarzt', start: at(8, 30), end: at(9, 30), participantIds: [first!.id] },
    { id: 's2', title: 'Einkaufen', start: at(11), end: at(12), participantIds: everyone },
    ...(second
      ? [
          {
            id: 's3',
            title: 'Training',
            start: at(17),
            end: at(18, 30),
            participantIds: [second.id],
          },
        ]
      : []),
    { id: 's4', title: 'Abendessen', start: at(19), end: at(20, 30), participantIds: everyone },
  ];
}

export function CalendarPage({ me }: { me: Me }) {
  const [day, setDay] = useState(() => addDays(new Date(), 0));
  const members = useQuery({
    queryKey: ['household', 'members'],
    queryFn: () => api<Member[]>('/household/members'),
  });

  // Eigene Spalte zuerst, danach die anderen Personen des Haushalts
  const columns: CalendarColumn[] = [...(members.data ?? [])]
    .sort((a, b) => Number(b.id === me.user.id) - Number(a.id === me.user.id))
    .map((m) => ({ id: m.id, name: m.displayName }));
  const isToday = day.toDateString() === new Date().toDateString();

  return (
    <main className="page">
      <PageHeader title="Kalender" subtitle={dayLabel.format(day)} />

      <nav className="day-nav" aria-label="Tag wechseln">
        <button
          className="button secondary icon-button"
          onClick={() => setDay((d) => addDays(d, -1))}
          aria-label="Vorheriger Tag"
        >
          <CaretLeftIcon className="icon-sm" aria-hidden />
        </button>
        <button
          className="button secondary"
          onClick={() => setDay(addDays(new Date(), 0))}
          disabled={isToday}
        >
          Heute
        </button>
        <button
          className="button secondary icon-button"
          onClick={() => setDay((d) => addDays(d, 1))}
          aria-label="Nächster Tag"
        >
          <CaretRightIcon className="icon-sm" aria-hidden />
        </button>
      </nav>

      {columns.length > 0 && (
        <DayView day={day} columns={columns} events={sampleEvents(day, columns)} />
      )}
    </main>
  );
}
