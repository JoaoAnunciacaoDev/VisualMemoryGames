import { queryOptions } from '@tanstack/react-query';
import api from '@/services/api';
import type { User } from '@/types';

const TRANSIENT_STATUSES = new Set([502, 503, 504, 520, 522, 524]);

export function getAuthErrorStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    return (error as { response?: { status?: number } }).response?.status;
  }
  return undefined;
}

export function isTransientAuthError(error: unknown): boolean {
  const status = getAuthErrorStatus(error);
  if (status !== undefined) {
    return TRANSIENT_STATUSES.has(status);
  }
  return error instanceof TypeError;
}

export const authKeys = {
  all: ['auth'] as const,
  currentUser: () => [...authKeys.all, 'me'] as const,
};

export const currentUserQuery = () => queryOptions({
  queryKey: authKeys.currentUser(),
  queryFn: async () => (await api.get<User>('/users/me')).data,
  retry: (failureCount, error) => isTransientAuthError(error) && failureCount < 2,
  retryDelay: (attemptIndex) => Math.min(1500 * (attemptIndex + 1), 4000),
});
