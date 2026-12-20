import {
  CalendarBlankIcon,
  CaretRightIcon,
  ForkKnifeIcon,
  ListChecksIcon,
  type Icon,
} from '@phosphor-icons/react';
import type { Me } from '@gepurzel/shared';
import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';

function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 11) return 'Guten Morgen';
  if (hour < 18) return 'Hallo';
  return 'Guten Abend';
}

const TODAY: { to: string; icon: Icon; title: string; text: string }[] = [
  { to: '/kalender', icon: CalendarBlankIcon, title: 'Kalender', text: 'Eure Termine für heute' },
  { to: '/todos', icon: ListChecksIcon, title: 'To-dos', text: 'Heute ist nichts fällig' },
  { to: '/essen', icon: ForkKnifeIcon, title: 'Essen', text: 'Noch nichts geplant' },
];

export function HomePage({ me }: { me: Me }) {
  const date = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <main className="page">
      <PageHeader
        title={`${greeting()}, ${me.user.displayName}`}
        subtitle={date.format(new Date())}
      />

      <section className="section">
        <h2 className="section-title">Heute</h2>
        <ul className="list">
          {TODAY.map(({ to, icon: RowIcon, title, text }) => (
            <li key={to}>
              <Link className="list-row" to={to}>
                <RowIcon aria-hidden />
                <span className="list-row-text">
                  {title}
                  <small>{text}</small>
                </span>
                <CaretRightIcon className="list-row-chevron" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
