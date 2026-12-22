import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthStatus,
  ChangePasswordInput,
  CreateHouseholdInput,
  LoginInput,
  Me,
  SetupInput,
  SwitchHouseholdInput,
  UpdateProfileInput,
} from '@gepurzel/shared';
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

/** Gerätespeicher, der sich auf Daten eines Haushalts bezieht (Liste, Markt, letzte Unterseite) */
const HOUSEHOLD_STORAGE_KEYS = [
  'gepurzel.haushalt',
  'gepurzel.essen',
  'gepurzel.einkaufsliste',
  'gepurzel.markt',
];

/**
 * Nach einem Haushaltswechsel: alle Daten des bisherigen Haushalts verwerfen und die
 * Person neu laden. Danach lädt jede Seite die Daten des neuen Haushalts.
 */
function useHouseholdChange<T>(path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: T) => api(path, { method: 'POST', body: input }),
    onSuccess: async () => {
      for (const key of HOUSEHOLD_STORAGE_KEYS) localStorage.removeItem(key);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });
}

export const useSwitchHousehold = () =>
  useHouseholdChange<SwitchHouseholdInput>('/household/switch');

export const useCreateHousehold = () => useHouseholdChange<CreateHouseholdInput>('/household/new');

/** Haushalt verlassen; war es der gerade gewählte, geht es im ersten anderen weiter */
export const useLeaveHousehold = () => useHouseholdChange<SwitchHouseholdInput>('/household/leave');

/** Eigenes Passwort ändern (andere Geräte werden abgemeldet) */
export function useChangePassword() {
  return useMutation({
    mutationFn: (input: ChangePasswordInput) =>
      api('/auth/password', { method: 'POST', body: input }),
  });
}

/** Eigenes Profil ändern: Name, E-Mail, Emoji */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProfileInput) => api('/auth/me', { method: 'PATCH', body: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      await queryClient.invalidateQueries({ queryKey: ['household', 'members'] });
    },
  });
}
