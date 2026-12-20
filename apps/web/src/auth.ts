import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthStatus, LoginInput, Me, SetupInput } from '@gepurzel/shared';
import { api, ApiError } from './api';

export function useAuthStatus() {
  return useQuery({ queryKey: ['auth', 'status'], queryFn: () => api<AuthStatus>('/auth/status') });
}

/** Aktuelle Person. `null` heißt: nicht angemeldet. */
export function useMe() {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return await api<Me>('/auth/me');
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
  });
}

function useAuthMutation<T>(fn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['auth'] }),
  });
}

export const useLogin = () =>
  useAuthMutation((input: LoginInput) => api('/auth/login', { method: 'POST', body: input }));

export const useSetup = () =>
  useAuthMutation((input: SetupInput) => api('/auth/setup', { method: 'POST', body: input }));

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      // Erst als abgemeldet markieren (zeigt sofort die Anmeldung), dann alle übrigen Daten verwerfen
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
    },
  });
}
