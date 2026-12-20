import { ListChecksIcon } from '@phosphor-icons/react';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';

export function TodosPage() {
  return (
    <main className="page">
      <PageHeader title="To-dos" />
      <EmptyState icon={ListChecksIcon} title="Noch keine To-dos">
        Hier landen bald eure Aufgaben, Fristen und Routinen.
      </EmptyState>
    </main>
  );
}
