import { queryOptions } from '@tanstack/react-query';
import api from '@/services/api';
import { fetchAllPages } from '@/services/pagination';
import type { UserGameSession } from '@/types';

export interface CreateSessionInput {
  played_on: string;
  duration_minutes: number;
  notes: string | null;
  sync_to_total: boolean;
}

export interface UpdateSessionInput {
  played_on: string;
  duration_minutes: number;
  notes: string | null;
}

export const sessionKeys = {
  all: ['sessions'] as const,
  forGame: (userGameId: string) => [...sessionKeys.all, userGameId] as const,
};

export const userGameSessionsQuery = (userGameId: string) => queryOptions({
  queryKey: sessionKeys.forGame(userGameId),
  queryFn: () => fetchAllPages<UserGameSession>(`/user-games/${userGameId}/sessions`),
});

export async function saveGameSession({
  userGameId,
  sessionId,
  input,
}: {
  userGameId: string;
  sessionId?: string;
  input: CreateSessionInput | UpdateSessionInput;
}): Promise<UserGameSession> {
  if (sessionId) {
    const response = await api.put<UserGameSession>(
      `/user-games/${userGameId}/sessions/${sessionId}`,
      input,
    );
    return response.data;
  }
  const response = await api.post<UserGameSession>(
    `/user-games/${userGameId}/sessions`,
    input,
  );
  return response.data;
}

export async function deleteGameSession({
  userGameId,
  sessionId,
}: {
  userGameId: string;
  sessionId: string;
}): Promise<{ updated_hours_played?: number | null }> {
  const response = await api.delete<{ updated_hours_played?: number | null }>(
    `/user-games/${userGameId}/sessions/${sessionId}`,
  );
  return response.data ?? {};
}
