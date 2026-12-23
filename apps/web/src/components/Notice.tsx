import type { ReactNode } from 'react';
import {
  CheckCircleIcon,
  InfoIcon,
  WarningCircleIcon,
  WarningIcon,
  type Icon,
} from '@phosphor-icons/react';

type Tone = 'info' | 'success' | 'warning' | 'error';
const ICONS: Record<Tone, Icon> = {
  info: InfoIcon,
  success: CheckCircleIcon,
  warning: WarningIcon,
  error: WarningCircleIcon,
};

/** Kurze Rückmeldung in einer Statusfarbe: Gespeichert, Warnung, Fehler, Hinweis */
export function Notice({ tone = 'info', children }: { tone?: Tone; children: ReactNode }) {
  const ToneIcon = ICONS[tone];
  return (
    <p className="notice" data-tone={tone} role={tone === 'error' ? 'alert' : 'status'}>
      <ToneIcon className="icon-sm" weight="fill" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
