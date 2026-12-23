import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createCatalogIndex, type CatalogArticleDto } from '@gepurzel/shared';
import type {
  AiChatInput,
  AiChatReply,
  AiReference,
  AiResolvedReference,
  CalendarEventDto,
  EventEntryDto,
  EventEntryInput,
  GoogleStatus,
  IcsImportInput,
  IcsImportResult,
  IcsPreview,
  ImportSourceDto,
  Member,
  ProjectDto,
  ProjectInput,
  ProjectUpdate,
  ReminderCreate,
  ReminderDto,
  ReminderUpdate,
  ShoppingArticleDto,
  ShoppingItemDto,
  ShoppingItemInput,
  ShoppingItemUpdate,
  ShoppingListDto,
  ShoppingListInput,
  ShoppingStoreDto,
  ShoppingStoreInput,
  TodoDto,
  TodoInput,
  TodoSuggestion,
  TodoUpdate,
} from '@gepurzel/shared';
import { normalizeSlots } from '@gepurzel/shared';
import type {
  DraftMeal,
  MealEntryDto,
  MealPlanAdoptInput,
  MealPlanAdoptResult,
  MealPlanGenerateInput,
  MealPlanGenerateResult,
  MealReplaceInput,
  MealSettings,
  RecipeContent,
  RecipeContentInput,
  RecipeDto,
  RecipeGenerateInput,
  RecipeRatingInput,
  RecipeShoppingInput,
  RecipeSummaryDto,
  ShoppingAddResult,
} from '@gepurzel/shared';
import { api } from '../api';

/* ---------- Haushalt ---------- */

export const useMembers = () =>
  useQuery({
    queryKey: ['household', 'members'],
    queryFn: () => api<Member[]>('/household/members'),
    staleTime: 5 * 60_000,
  });

/* ---------- Termine ---------- */

export function useEvents(from: Date, to: Date) {
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  return useQuery({
    queryKey: ['events', from.toISOString(), to.toISOString()],
    queryFn: () => api<CalendarEventDto[]>(`/events?${params.toString()}`),
    refetchInterval: 5 * 60_000,
    // Beim Blättern und Nachladen die bisherigen Termine stehen lassen statt kurz leer zu zeigen
    placeholderData: keepPreviousData,
  });
}

/**
 * Alle Termine eines Eintrags mit Erinnerungen, zum Bearbeiten. Nicht zwischengespeichert: der
 * Dialog übernimmt die Werte beim Öffnen und soll nie mit alten Daten starten.
 */
export const useEventEntry = (eventId: string | undefined) =>
  useQuery({
    queryKey: ['events', 'entry', eventId],
    queryFn: () => api<EventEntryDto>(`/events/${eventId ?? ''}/entry`),
    enabled: Boolean(eventId),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

/** Eintrag mit einem oder mehreren Terminen (ohne Aufgabe) vollständig speichern */
export function useSaveEventEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EventEntryInput) =>
      api<CalendarEventDto[]>('/events/entry', { method: 'PUT', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reminders'] });
      void queryClient.invalidateQueries({ queryKey: ['todos', 'event'] });
      return queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

/** Löscht den ganzen Eintrag, zu dem der Termin gehört */
export function useDeleteEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/events/${id}/entry`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reminders'] });
      return queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

/* ---------- Aufgaben ---------- */

/** Nach jeder Änderung an Aufgaben: alle Aufgabenansichten und der Projektfortschritt */
function invalidateTasks(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ['projects'] });
  // Erinnerungen wandern mit Terminen mit und zeigen, ob die Aufgabe erledigt ist
  void queryClient.invalidateQueries({ queryKey: ['reminders'] });
  return queryClient.invalidateQueries({ queryKey: ['todos'] });
}

// Schlüssel: ['todos','list'], ['todos','scheduled',von,bis], ['todos','event',id],
// ['todos','suggestions',tag]. Ein invalidate auf ['todos'] aktualisiert alle Ansichten:
// Aufgabenliste, Kalender, Checkliste im Termin und Startseite.

export const useTodos = () =>
  useQuery({
    queryKey: ['todos', 'list'],
    queryFn: () => api<TodoDto[]>('/todos'),
    refetchInterval: 60_000,
  });

/** Eingeplante Aufgaben für den Kalender (Tage einschließlich) */
export function useScheduledTodos(from: string, to: string) {
  return useQuery({
    queryKey: ['todos', 'scheduled', from, to],
    queryFn: () =>
      api<TodoDto[]>(`/todos/scheduled?${new URLSearchParams({ from, to }).toString()}`),
    placeholderData: keepPreviousData,
  });
}

/** Alle Aufgaben eines Projekts, auch erledigte */
export const useProjectTodos = (projectId: string | undefined) =>
  useQuery({
    queryKey: ['todos', 'project', projectId],
    queryFn: () => api<TodoDto[]>(`/todos/by-project?projectId=${projectId ?? ''}`),
    enabled: Boolean(projectId),
  });

/** Aufgaben eines Termins (Checkliste) */
export const useEventTodos = (eventId: string | undefined) =>
  useQuery({
    queryKey: ['todos', 'event', eventId],
    queryFn: () => api<TodoDto[]>(`/todos/by-event?eventId=${eventId ?? ''}`),
    enabled: Boolean(eventId),
  });

export const useTodoSuggestions = (day: string, enabled: boolean) =>
  useQuery({
    queryKey: ['todos', 'suggestions', day],
    queryFn: () => api<TodoSuggestion[]>(`/todos/suggestions?date=${day}`),
    enabled,
  });

export function useSaveTodo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: TodoInput | TodoUpdate }) =>
      id
        ? api<TodoDto>(`/todos/${id}`, { method: 'PATCH', body: input })
        : api<TodoDto>('/todos', { method: 'POST', body: input }),
    onSuccess: () => invalidateTasks(queryClient),
  });
}

/** Änderung so anwenden, wie die API sie speichert (für die sofortige Anzeige) */
function applyPatch(todo: TodoDto, patch: TodoUpdate): TodoDto {
  const next = { ...todo };
  for (const key of [
    'title',
    'notes',
    'dueDate',
    'color',
    'eventId',
    'projectId',
    'kind',
  ] as const) {
    if (patch[key] !== undefined) (next as Record<string, unknown>)[key] = patch[key];
  }
  if (patch.assigneeIds) next.assigneeIds = patch.assigneeIds;
  if (patch.slots !== undefined) {
    const slots = normalizeSlots(patch.slots);
    if (slots.ok) next.slots = slots.value;
  }
  if (patch.done !== undefined && patch.done !== todo.done) {
    next.done = patch.done;
    next.doneAt = patch.done ? new Date().toISOString() : null;
  }
  return next;
}

/**
 * Teiländerung mit sofortiger Anzeige in allen Ansichten (abhaken, einplanen, verschieben,
 * Planung entfernen), ohne auf den Server zu warten.
 */
export function usePatchTodo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: TodoUpdate }) =>
      api<TodoDto>(`/todos/${id}`, { method: 'PATCH', body: patch }),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] });
      queryClient.setQueriesData<TodoDto[]>({ queryKey: ['todos'] }, (todos) =>
        Array.isArray(todos) ? todos.map((t) => (t.id === id ? applyPatch(t, patch) : t)) : todos,
      );
      // Erinnerungskarten zeigen sofort, ob ihre Aufgabe erledigt ist
      if (patch.done !== undefined) {
        const done = patch.done;
        queryClient.setQueriesData<ReminderDto[]>({ queryKey: ['reminders'] }, (list) =>
          Array.isArray(list)
            ? list.map((r) =>
                r.anchor.type === 'task' && r.anchor.id === id
                  ? { ...r, anchor: { ...r.anchor, done } }
                  : r,
              )
            : list,
        );
      }
    },
    onSettled: () => invalidateTasks(queryClient),
  });
}

/** Abhaken bzw. wieder öffnen (für alle Zuständigen gemeinsam) */
export function useToggleTodo() {
  const patch = usePatchTodo();
  return {
    ...patch,
    mutate: ({ id, done }: { id: string; done: boolean }) => patch.mutate({ id, patch: { done } }),
  };
}

export function useDeleteTodo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/todos/${id}`, { method: 'DELETE' }),
    onSuccess: () => invalidateTasks(queryClient),
  });
}

/* ---------- Erinnerungen ---------- */

// Schlüssel: ['reminders','list'] (Bereich und Startseite), ['reminders','event',id],
// ['reminders','todo',id] (Dialoge). invalidate auf ['reminders'] aktualisiert alle.

export const useReminders = () =>
  useQuery({
    queryKey: ['reminders', 'list'],
    queryFn: () => api<ReminderDto[]>('/reminders'),
    // Fällige Erinnerungen erscheinen auch bei geöffneter App (Zeit prüft die Ansicht minütlich)
    refetchInterval: 5 * 60_000,
  });

/** Erinnerungen eines Termins bzw. einer Aufgabe (für den Dialog) */
export function useItemReminders(owner: { eventId?: string; todoId?: string }) {
  const [kind, id] = owner.eventId ? ['event', owner.eventId] : ['todo', owner.todoId];
  return useQuery({
    queryKey: ['reminders', kind, id],
    queryFn: () => api<ReminderDto[]>(`/reminders?${kind}Id=${id ?? ''}`),
    enabled: Boolean(id),
  });
}

export function useSaveReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ReminderCreate | ReminderUpdate }) =>
      id
        ? api<ReminderDto>(`/reminders/${id}`, { method: 'PATCH', body: input })
        : api<ReminderDto>('/reminders', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders'] }),
  });
}

export function useDeleteReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/reminders/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders'] }),
  });
}

/* ---------- Datenimport ---------- */

export const useImportSources = () =>
  useQuery({
    queryKey: ['import', 'sources'],
    queryFn: () => api<ImportSourceDto[]>('/import/sources'),
  });

/** Vorschau: schreibt nichts */
export const useIcsPreview = () =>
  useMutation({
    mutationFn: (input: IcsImportInput) =>
      api<IcsPreview>('/import/ics/preview', { method: 'POST', body: input }),
  });

/** Import nach Bestätigung; danach alle betroffenen Ansichten neu laden */
export function useIcsImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: IcsImportInput) =>
      api<IcsImportResult>('/import/ics', { method: 'POST', body: input }),
    onSuccess: () => {
      for (const key of ['events', 'todos', 'reminders', 'import']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}

/* ---------- Projekte ---------- */

export const useProjects = () =>
  useQuery({ queryKey: ['projects'], queryFn: () => api<ProjectDto[]>('/projects') });

export function useSaveProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ProjectInput | ProjectUpdate }) =>
      id
        ? api<ProjectDto>(`/projects/${id}`, { method: 'PATCH', body: input })
        : api<ProjectDto>('/projects', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects'] }),
  });
}

/** Löscht ein Projekt; seine Aufgaben bleiben (ohne Projekt) */
export function useDeleteProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/projects/${id}`, { method: 'DELETE' }),
    onSuccess: () => invalidateTasks(queryClient),
  });
}

/* ---------- Einkauf ---------- */

// Schlüssel: ['shopping', 'items', listId], ['shopping', 'lists'], ['shopping', 'articles'].
// Ein invalidate auf ['shopping'] aktualisiert damit Artikel, Zähler der Listen und Vorschläge.

export const useShoppingLists = () =>
  useQuery({
    queryKey: ['shopping', 'lists'],
    queryFn: () => api<ShoppingListDto[]>('/shopping/lists'),
    refetchInterval: 30_000,
  });

export function useSaveShoppingList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ShoppingListInput }) =>
      id
        ? api<ShoppingListDto>(`/shopping/lists/${id}`, { method: 'PATCH', body: input })
        : api<ShoppingListDto>('/shopping/lists', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shopping', 'lists'] }),
  });
}

export function useDeleteShoppingList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/shopping/lists/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shopping', 'lists'] }),
  });
}

/** Artikel einer Liste (ohne listId: nichts laden) */
export const useShopping = (listId: string | undefined) =>
  useQuery({
    queryKey: ['shopping', 'items', listId],
    queryFn: () => api<ShoppingItemDto[]>(`/shopping?list=${listId}`),
    enabled: Boolean(listId),
    refetchInterval: 30_000,
  });

export function useAddShoppingItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ShoppingItemInput) =>
      api<ShoppingItemDto>('/shopping', { method: 'POST', body: input }),
    // ['shopping'] umfasst auch ['shopping', 'articles']: neue eigene Artikel erscheinen sofort
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shopping'] }),
  });
}

export function useUpdateShoppingItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ShoppingItemUpdate }) =>
      api<ShoppingItemDto>(`/shopping/${id}`, { method: 'PATCH', body: input }),
    onMutate: async ({ id, input }) => {
      await queryClient.cancelQueries({ queryKey: ['shopping', 'items'] });
      queryClient.setQueriesData<ShoppingItemDto[]>({ queryKey: ['shopping', 'items'] }, (items) =>
        items?.map((item) =>
          item.id === id
            ? {
                ...item,
                ...(input.quantity !== undefined ? { quantity: input.quantity ?? null } : {}),
                ...(input.category ? { category: input.category } : {}),
                ...(input.icon ? { icon: input.icon } : {}),
                ...(input.done !== undefined
                  ? { done: input.done, doneAt: input.done ? new Date().toISOString() : null }
                  : {}),
              }
            : item,
        ),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['shopping'] }),
  });
}

export function useDeleteShoppingItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/shopping/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shopping'] }),
  });
}

/** Artikel, die der Haushalt schon genutzt hat (auch selbst eingetragene), für Vorschläge */
export const useShoppingArticles = () =>
  useQuery({
    queryKey: ['shopping', 'articles'],
    queryFn: () => api<ShoppingArticleDto[]>('/shopping/articles'),
    staleTime: 60_000,
  });

const EMPTY_CATALOG = createCatalogIndex([]);

/** Basiskatalog, aufbereitet für Suche, Icons und Mengen. Ändert sich nur mit einer neuen Version. */
export const useCatalog = () =>
  useQuery({
    queryKey: ['catalog'],
    queryFn: () => api<CatalogArticleDto[]>('/shopping/catalog'),
    select: createCatalogIndex,
    staleTime: 24 * 60 * 60_000,
    gcTime: Infinity,
  }).data ?? EMPTY_CATALOG;

export const useStores = () =>
  useQuery({
    queryKey: ['stores'],
    queryFn: () => api<ShoppingStoreDto[]>('/shopping/stores'),
    staleTime: 5 * 60_000,
  });

export function useSaveStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ShoppingStoreInput }) =>
      id
        ? api<ShoppingStoreDto>(`/shopping/stores/${id}`, { method: 'PATCH', body: input })
        : api<ShoppingStoreDto>('/shopping/stores', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['stores'] }),
  });
}

export function useDeleteStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/shopping/stores/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['stores'] }),
  });
}

/* ---------- Rezepte ---------- */

// Schlüssel: ['recipes','list'], ['recipes','detail',id]; ['meals','range',von,bis],
// ['meals','settings']. Der Wochenplan zeigt Bilder der Rezepte, hängt also von beiden ab.

export const useRecipes = () =>
  useQuery({
    queryKey: ['recipes', 'list'],
    queryFn: () => api<RecipeSummaryDto[]>('/recipes'),
  });

export function useRecipe(id: string | undefined) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['recipes', 'detail', id],
    queryFn: async () => {
      const recipe = await api<RecipeDto>(`/recipes/${id}`);
      const before = queryClient.getQueryData<RecipeDto>(['recipes', 'detail', id]);
      if (before && before.imageId !== recipe.imageId) {
        void queryClient.invalidateQueries({ queryKey: ['recipes', 'list'] });
        void queryClient.invalidateQueries({ queryKey: ['meals', 'range'] });
      }
      return recipe;
    },
    enabled: Boolean(id),
    // Ein Bild entsteht im Hintergrund: nachsehen, bis es da ist
    refetchInterval: (query) => (query.state.data?.imageJob?.status === 'pending' ? 3000 : false),
  });
}

function useInvalidateMeals() {
  const queryClient = useQueryClient();
  return (...keys: string[]) =>
    Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}

export function useSaveRecipe() {
  const invalidate = useInvalidateMeals();
  return useMutation({
    mutationFn: ({ id, content }: { id?: string; content: RecipeContentInput }) =>
      id
        ? api<RecipeDto>(`/recipes/${id}`, { method: 'PUT', body: content })
        : api<RecipeDto>('/recipes', { method: 'POST', body: content }),
    onSuccess: () => invalidate('recipes', 'meals'),
  });
}

export function useRecipeAction() {
  const invalidate = useInvalidateMeals();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'duplicate' | 'delete' }) =>
      action === 'duplicate'
        ? api<RecipeDto>(`/recipes/${id}/duplicate`, { method: 'POST' })
        : api<undefined>(`/recipes/${id}`, { method: 'DELETE' }),
    onSuccess: () => invalidate('recipes', 'meals'),
  });
}

/** Eigene Sterne setzen oder zurücknehmen; sofort sichtbar */
export function useRateRecipe(userId: string) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateMeals();
  return useMutation({
    mutationFn: ({ id, stars }: { id: string } & RecipeRatingInput) =>
      api<RecipeDto>(`/recipes/${id}/rating`, { method: 'PUT', body: { stars } }),
    onMutate: ({ id, stars }) =>
      queryClient.setQueryData<RecipeDto>(
        ['recipes', 'detail', id],
        (r) =>
          r && {
            ...r,
            ratings: [
              ...r.ratings.filter((x) => x.userId !== userId),
              ...(stars === null ? [] : [{ userId, stars }]),
            ],
          },
      ),
    onSettled: () => invalidate('recipes'),
  });
}

/** Geplantes Gericht dauerhaft in die Bibliothek aufnehmen */
export function useSaveMealRecipe() {
  const invalidate = useInvalidateMeals();
  return useMutation({
    mutationFn: (entryId: string) =>
      api<RecipeDto>(`/meal-plans/entries/${entryId}/recipe`, { method: 'POST' }),
    onSuccess: () => invalidate('recipes', 'meals'),
  });
}

/** Foto hochladen (Base64), Bild erzeugen lassen oder entfernen */
export function useRecipeImage() {
  const invalidate = useInvalidateMeals();
  return useMutation({
    mutationFn: async ({
      id,
      ...change
    }: { id: string } & (
      { action: 'upload'; file: () => Promise<string> } | { action: 'generate' | 'remove' }
    )): Promise<void> => {
      if (change.action === 'upload') {
        await api(`/recipes/${id}/image`, { method: 'PUT', body: { data: await change.file() } });
      } else if (change.action === 'generate') {
        await api(`/recipes/${id}/image/generate`, { method: 'POST' });
      } else {
        await api(`/recipes/${id}/image`, { method: 'DELETE' });
      }
    },
    onSuccess: () => invalidate('recipes', 'meals'),
  });
}

/** Rezeptvorschlag der KI; speichert nichts */
export const useGenerateRecipe = () =>
  useMutation({
    mutationFn: (input: RecipeGenerateInput) =>
      api<RecipeContent>('/recipes/generate', { method: 'POST', body: input }),
  });

export function useShopRecipe() {
  const invalidate = useInvalidateMeals();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RecipeShoppingInput }) =>
      api<ShoppingAddResult>(`/recipes/${id}/shopping`, { method: 'POST', body: input }),
    onSuccess: () => invalidate('shopping'),
  });
}

/* ---------- Wochenplan ---------- */

/** Geplante Gerichte, Tage einschließlich (YYYY-MM-DD) */
export const useMeals = (from: string, to: string) =>
  useQuery({
    queryKey: ['meals', 'range', from, to],
    queryFn: () =>
      api<MealEntryDto[]>(`/meal-plans?${new URLSearchParams({ from, to }).toString()}`),
    refetchInterval: 5 * 60_000,
    placeholderData: keepPreviousData,
  });

export const useMealSettings = () =>
  useQuery({
    queryKey: ['meals', 'settings'],
    queryFn: () => api<MealSettings>('/meal-plans/settings'),
  });

export function useSaveMealSettings() {
  const invalidate = useInvalidateMeals();
  return useMutation({
    mutationFn: (input: MealSettings) =>
      api<MealSettings>('/meal-plans/settings', { method: 'PUT', body: input }),
    onSuccess: () => invalidate('meals'),
  });
}

/** Entwurf erzeugen; speichert nichts auf dem Server */
export const useGeneratePlan = (
  onDone: (result: MealPlanGenerateResult, input: MealPlanGenerateInput) => void,
) =>
  useMutation({
    mutationFn: (input: MealPlanGenerateInput) =>
      api<MealPlanGenerateResult>('/meal-plans/generate', { method: 'POST', body: input }),
    // hier statt beim Aufruf: kommt auch an, wenn die Seite inzwischen verlassen wurde
    onSuccess: onDone,
  });

/** Ein Gericht ersetzen oder anpassen; speichert nichts */
export const useReplaceMeal = () =>
  useMutation({
    mutationFn: (input: MealReplaceInput) =>
      api<DraftMeal>('/meal-plans/replace', { method: 'POST', body: input }),
  });

export function useAdoptPlan() {
  const invalidate = useInvalidateMeals();
  return useMutation({
    mutationFn: (input: MealPlanAdoptInput) =>
      api<MealPlanAdoptResult>('/meal-plans/adopt', { method: 'POST', body: input }),
    onSuccess: () => invalidate('meals', 'recipes', 'shopping'),
  });
}

/* ---------- Google ---------- */

export const useGoogleStatus = () =>
  useQuery({
    queryKey: ['integrations', 'google'],
    queryFn: () => api<GoogleStatus>('/integrations/google'),
  });

export function useGoogleAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: 'sync' | 'disconnect') =>
      action === 'sync'
        ? api<void>('/integrations/google/sync', { method: 'POST' })
        : api<void>('/integrations/google', { method: 'DELETE' }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['integrations', 'google'] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

/* ---------- KI ---------- */

/** Anfrage an den Assistenten; was er geändert hat, wird danach neu geladen */
export function useAiChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AiChatInput) =>
      api<AiChatReply>('/ai/chat', { method: 'POST', body: input }),
    onSuccess: (reply) => {
      for (const key of reply.invalidate) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}

/**
 * Aktueller Stand der Objekte unter einer Antwort. Startet mit dem Stand aus der Antwort und
 * frischt sich auf, sobald `['ai-references']` verworfen wird (Rückkehr in den Chat).
 */
export const useAiReferences = (
  references: AiReference[],
  initial: AiResolvedReference[],
  receivedAt: number,
) =>
  useQuery({
    queryKey: ['ai-references', references.map((r) => `${r.type}:${r.id}`), receivedAt],
    queryFn: () =>
      api<AiResolvedReference[]>('/ai/references', {
        method: 'POST',
        body: { references: references.map(({ type, id }) => ({ type, id })) },
      }),
    initialData: initial,
    initialDataUpdatedAt: receivedAt,
    staleTime: 60_000,
  });
