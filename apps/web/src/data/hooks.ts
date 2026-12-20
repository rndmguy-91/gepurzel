import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AiChatInput,
  AiChatReply,
  CalendarEventDto,
  CalendarEventInput,
  GoogleStatus,
  Member,
  ShoppingItemDto,
  ShoppingItemInput,
  ShoppingItemUpdate,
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

export const useShopping = () =>
  useQuery({
    queryKey: ['shopping'],
    queryFn: () => api<ShoppingItemDto[]>('/shopping'),
    refetchInterval: 30_000,
  });

export function useAddShoppingItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ShoppingItemInput) =>
      api<ShoppingItemDto>('/shopping', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shopping'] }),
  });
}

export function useUpdateShoppingItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ShoppingItemUpdate }) =>
      api<ShoppingItemDto>(`/shopping/${id}`, { method: 'PATCH', body: input }),
    onMutate: async ({ id, input }) => {
      await queryClient.cancelQueries({ queryKey: ['shopping'] });
      queryClient.setQueryData<ShoppingItemDto[]>(['shopping'], (items) =>
        items?.map((item) =>
          item.id === id
            ? {
                ...item,
                ...(input.quantity !== undefined ? { quantity: input.quantity ?? null } : {}),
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
