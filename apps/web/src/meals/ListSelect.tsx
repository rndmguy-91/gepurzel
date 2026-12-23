import { FormRow } from '../components/List';
import { useShoppingLists } from '../data/hooks';

/** Zeile „Einkaufsliste“: vorhandene Liste oder keine */
export function ListSelect({
  label = 'Einkaufsliste',
  value,
  none = 'Keine',
  onChange,
}: {
  label?: string;
  value: string | null;
  /** Bezeichnung für „keine Liste“ */
  none?: string;
  onChange: (id: string | null) => void;
}) {
  const lists = useShoppingLists().data ?? [];
  return (
    <FormRow label={label} as="label">
      <select
        className="row-select"
        value={lists.some((l) => l.id === value) ? (value ?? '') : ''}
        onChange={(e) => onChange(e.target.value || null)}
      >
        <option value="">{none}</option>
        {lists.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </select>
    </FormRow>
  );
}

/** Vorgewählte Liste: Standard des Haushalts; gibt es sie nicht mehr, die erste vorhandene */
export function defaultList(
  lists: readonly { id: string }[],
  preferred: string | null | undefined,
): string | null {
  return lists.find((l) => l.id === preferred)?.id ?? lists[0]?.id ?? null;
}
