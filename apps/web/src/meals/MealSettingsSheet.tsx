import { useState, type FormEvent } from 'react';
import {
  mealSettingsSchema,
  weekdayNames,
  MAX_SERVINGS,
  type MealSettings,
} from '@gepurzel/shared';
import { Checkbox } from '../components/Checkbox';
import { FormError } from '../components/FormError';
import { FormGroup, FormRow, ListGroup, ListRow } from '../components/List';
import { EntryHeader, Sheet } from '../components/Sheet';
import { Stepper } from '../components/Stepper';
import { NoteInput } from '../components/TitleInput';
import { useMealSettings, useSaveMealSettings } from '../data/hooks';
import { ListSelect } from './ListSelect';

/** Dauerhafte Vorgaben des Haushalts für Wochenpläne und Rezepte der KI */
export function MealSettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useMealSettings();
  return (
    <Sheet title="Vorgaben" open={open} onClose={onClose} ownHeader>
      {open &&
        (settings.data ? (
          <SettingsForm settings={settings.data} onDone={onClose} />
        ) : (
          <FormError error={settings.error} />
        ))}
    </Sheet>
  );
}

const toLines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

function SettingsForm({ settings, onDone }: { settings: MealSettings; onDone: () => void }) {
  const save = useSaveMealSettings();
  const [days, setDays] = useState(settings.days);
  const [restrictions, setRestrictions] = useState(settings.restrictions.join('\n'));
  const [preferences, setPreferences] = useState(settings.preferences.join('\n'));
  const [pantry, setPantry] = useState(settings.pantry.join('\n'));
  const [instructions, setInstructions] = useState(settings.instructions);
  const [listId, setListId] = useState(settings.shoppingListId);
  const [numbers, setNumbers] = useState({
    kcalPerServing: String(settings.kcalPerServing ?? ''),
    minutes: String(settings.minutes ?? ''),
    maxMeatDishes: String(settings.maxMeatDishes ?? ''),
  });
  const [invalid, setInvalid] = useState<Error | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const number = (text: string) => (text === '' ? null : Number(text));
    const parsed = mealSettingsSchema.safeParse({
      days,
      restrictions: toLines(restrictions),
      preferences: toLines(preferences),
      pantry: toLines(pantry),
      instructions,
      shoppingListId: listId,
      kcalPerServing: number(numbers.kcalPerServing),
      minutes: number(numbers.minutes),
      maxMeatDishes: number(numbers.maxMeatDishes),
    });
    if (!parsed.success) {
      setInvalid(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setInvalid(null);
    save.mutate(parsed.data, { onSuccess: onDone });
  }

  const setDay = (index: number, change: Partial<MealSettings['days'][number]>) =>
    setDays((list) => list.map((d, i) => (i === index ? { ...d, ...change } : d)));

  const numberRow = (key: keyof typeof numbers, label: string, unit: string) => (
    <FormRow label={label} as="label">
      <input
        className="row-input"
        inputMode="numeric"
        autoComplete="off"
        placeholder="egal"
        maxLength={4}
        value={numbers[key]}
        onChange={(e) => {
          const value = e.target.value.replace(/\D/g, '');
          setNumbers((n) => ({ ...n, [key]: value }));
        }}
      />
      <span className="muted">{unit}</span>
    </FormRow>
  );

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="off">
      <EntryHeader
        title="Vorgaben"
        subtitle="Gelten für jeden neuen Wochenplan"
        saveLabel="Speichern"
        disabled={save.isPending}
        onClose={onDone}
      />
      <FormError error={invalid ?? save.error} />
      <FormGroup label="Kochtage und Portionen">
        <ListGroup>
          {days.map((d, i) => (
            <ListRow
              key={weekdayNames[i]}
              leading={
                <Checkbox
                  checked={d.servings !== null}
                  label={`${weekdayNames[i]} kochen`}
                  onChange={(on) => setDay(i, { servings: on ? 2 : null })}
                />
              }
              leadingSize="check"
              label={weekdayNames[i]}
              detail={
                d.servings !== null && (
                  <input
                    className="day-note"
                    aria-label={`Wunsch für ${weekdayNames[i]}`}
                    placeholder="Wunsch, z. B. schnell"
                    maxLength={200}
                    value={d.note}
                    onChange={(e) => setDay(i, { note: e.target.value })}
                  />
                )
              }
              actions={
                d.servings !== null && (
                  <Stepper
                    label={`Portionen am ${weekdayNames[i]}`}
                    value={d.servings}
                    max={MAX_SERVINGS}
                    onChange={(servings) => setDay(i, { servings })}
                  />
                )
              }
            />
          ))}
        </ListGroup>
      </FormGroup>

      <FormGroup label="Verbindlich">
        <ListGroup>
          <NoteInput
            label="Unverträglichkeiten und Verbote"
            placeholder={'Eine Angabe pro Zeile, z. B.\nSoja vermeiden'}
            value={restrictions}
            onChange={setRestrictions}
          />
        </ListGroup>
        <p className="form-hint">Gilt immer, auch wenn ein Wunsch der Woche etwas anderes sagt.</p>
      </FormGroup>

      <FormGroup label="Vorlieben">
        <ListGroup>
          <NoteInput
            label="Vorlieben"
            placeholder={'Eine Angabe pro Zeile, z. B.\nGern cremig und mit Soße'}
            value={preferences}
            onChange={setPreferences}
          />
          {numberRow('kcalPerServing', 'Pro Portion etwa', 'kcal')}
          {numberRow('minutes', 'Zubereitung etwa', 'Min.')}
          {numberRow('maxMeatDishes', 'Fleischgerichte höchstens', 'pro Woche')}
        </ListGroup>
      </FormGroup>

      <FormGroup label="Allgemeine Wünsche an die KI">
        <ListGroup>
          <NoteInput
            label="Allgemeine Wünsche"
            placeholder="Was sonst immer gelten soll"
            value={instructions}
            onChange={setInstructions}
          />
        </ListGroup>
      </FormGroup>

      <FormGroup label="Einkauf">
        <ListGroup>
          <ListSelect
            label="Standardliste"
            none="Erste Liste"
            value={listId}
            onChange={setListId}
          />
        </ListGroup>
      </FormGroup>

      <FormGroup label="Meist vorrätig">
        <ListGroup>
          <NoteInput
            label="Meist vorrätig"
            placeholder="Eine Zutat pro Zeile"
            value={pantry}
            onChange={setPantry}
          />
        </ListGroup>
        <p className="form-hint">Kommt nicht von selbst auf die Einkaufsliste.</p>
      </FormGroup>
    </form>
  );
}
