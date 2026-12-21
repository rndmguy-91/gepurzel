import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AiChatInput,
  AiChatReply,
  CalendarEventDto,
  CalendarEventInput,
  GoogleStatus,
  Member,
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

export function useSaveEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: CalendarEventInput }) =>
      id
        ? api<CalendarEventDto>(`/events/${id}`, { method: 'PUT', body: input })
        : api<CalendarEventDto>('/events', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/events/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
}

/* ---------- To-dos ---------- */

export const useTodos = () =>
  useQuery({ queryKey: ['todos'], queryFn: () => api<TodoDto[]>('/todos') });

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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todos'] }),
  });
}

/** Abhaken mit sofortiger Anzeige (optimistisch), ohne auf den Server zu warten. */
export function useToggleTodo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      api<TodoDto>(`/todos/${id}`, { method: 'PATCH', body: { done } }),
    onMutate: async ({ id, done }) => {
      await queryClient.cancelQueries({ queryKey: ['todos'], exact: true });
      queryClient.setQueryData<TodoDto[]>(['todos'], (todos) =>
        todos?.map((t) =>
          t.id === id ? { ...t, done, doneAt: done ? new Date().toISOString() : null } : t,
        ),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['todos'] }),
  });
}

export function useDeleteTodo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/todos/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todos'] }),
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

export const useAiChat = () =>
  useMutation({
    mutationFn: (input: AiChatInput) =>
      api<AiChatReply>('/ai/chat', { method: 'POST', body: input }),
  });
