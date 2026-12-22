import { useState, type FormEvent } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CaretDownIcon, CaretUpIcon, DotsSixVerticalIcon } from '@phosphor-icons/react';
import {
  shoppingCategories,
  standardCategoryOrder,
  type ShoppingCategory,
  type ShoppingStoreDto,
} from '@gepurzel/shared';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { Sheet } from '../components/Sheet';
import { useDeleteStore, useSaveStore } from '../data/hooks';
import { selectStore } from './selectedStore';

/** Eine Kategorie in der Laufreihenfolge: ziehen am Griff oder mit den Pfeilen tauschen. */
function CategoryRow({
  category,
  index,
  count,
  move,
}: {
  category: ShoppingCategory;
  index: number;
  count: number;
  move: (from: number, to: number) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: category });
  const label = shoppingCategories[category];
  return (
    <li
      ref={setNodeRef}
      className={isDragging ? 'order-row dragging' : 'order-row'}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="order-handle"
        aria-label={`${label} verschieben`}
        {...attributes}
        {...listeners}
      >
        <DotsSixVerticalIcon className="icon-md" weight="bold" aria-hidden />
      </button>
      <span className="order-position" aria-hidden>
        {index + 1}
      </span>
      <span className="shop-swatch" data-category={category} aria-hidden />
      <span className="order-label">{label}</span>
      <button
        type="button"
        className="icon-plain"
        aria-label={`${label} nach oben`}
        disabled={index === 0}
        onClick={() => move(index, index - 1)}
      >
        <CaretUpIcon className="icon-sm" aria-hidden />
      </button>
      <button
        type="button"
        className="icon-plain"
        aria-label={`${label} nach unten`}
        disabled={index === count - 1}
        onClick={() => move(index, index + 1)}
      >
        <CaretDownIcon className="icon-sm" aria-hidden />
      </button>
    </li>
  );
}

function StoreForm({
  store,
  canDelete,
  onDone,
}: {
  store: ShoppingStoreDto | undefined;
  canDelete: boolean;
  onDone: () => void;
}) {
  const save = useSaveStore();
  const remove = useDeleteStore();
  const [name, setName] = useState(store?.name ?? '');
  const [order, setOrder] = useState<ShoppingCategory[]>(
    store?.categoryOrder ?? standardCategoryOrder,
  );
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const move = (from: number, to: number) => setOrder((o) => arrayMove(o, from, to));

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    move(order.indexOf(active.id as ShoppingCategory), order.indexOf(over.id as ShoppingCategory));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate(
      { id: store?.id, input: { name, categoryOrder: order } },
      {
        onSuccess: (saved) => {
          // Ein neuer Markt wird gleich ausgewählt; Bearbeiten ändert die Auswahl nicht
          if (!store) selectStore(saved.id);
          onDone();
        },
      },
    );
  }

  return (
    <form className="sheet-form" autoComplete="off" onSubmit={onSubmit}>
      <Field
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="z. B. REWE Andernach"
        required
        maxLength={60}
        data-autofocus={store ? undefined : true}
      />
      <div className="order-section">
        <p className="order-hint">
          Reihenfolge, in der ihr durch den Markt geht. Am Griff ziehen oder mit den Pfeilen
          tauschen.
        </p>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            <ol className="order-list">
              {order.map((category, index) => (
                <CategoryRow
                  key={category}
                  category={category}
                  index={index}
                  count={order.length}
                  move={move}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        <button
          type="button"
          className="button-link"
          onClick={() => setOrder(standardCategoryOrder)}
        >
          Auf Standardreihenfolge zurücksetzen
        </button>
      </div>
      <FormError error={save.error ?? remove.error} />
      <button type="submit" className="button block" disabled={save.isPending}>
        {store ? 'Speichern' : 'Markt anlegen'}
      </button>
      {store && canDelete && (
        <button
          type="button"
          className="button secondary block"
          disabled={remove.isPending}
          onClick={() => {
            if (window.confirm(`„${store.name}“ löschen?`)) {
              remove.mutate(store.id, { onSuccess: onDone });
            }
          }}
        >
          Markt löschen
        </button>
      )}
    </form>
  );
}

/** Markt anlegen oder bearbeiten: Name und Laufreihenfolge der Kategorien. */
export function StoreSheet({
  open,
  store,
  canDelete,
  onClose,
}: {
  open: boolean;
  /** undefined = neuer Markt */
  store: ShoppingStoreDto | undefined;
  canDelete: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet title={store ? 'Markt bearbeiten' : 'Neuer Markt'} open={open} onClose={onClose}>
      {/* key: beim Wechsel des Markts frisch mit dessen Werten starten */}
      <StoreForm key={store?.id ?? 'neu'} store={store} canDelete={canDelete} onDone={onClose} />
    </Sheet>
  );
}
