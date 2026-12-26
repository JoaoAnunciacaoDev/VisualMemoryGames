import { queryOptions } from '@tanstack/react-query';
import api from '@/services/api';

export interface RecommendationGame {
  id: string;
  external_id: number;
  title: string;
  cover_url: string | null;
  igdb_url?: string | null;
  release_year: number | null;
  genres?: string[];
  platforms?: string[];
  rating?: number | null;
  source: 'igdb' | 'rawg' | 'catalog';
}

interface Store {
  id: number;
  name: string;
  url: string;
}

export interface RecommendationGameDetails {
  synopsis: string | null;
  genres: string[];
  igdb_url?: string | null;
  trailer_youtube_id?: string | null;
  trailer_url?: string | null;
  stores?: Store[];
  rating?: number | null;
}

export interface RecommendationCategory {
  title: string;
  games: RecommendationGame[];
}

export const RECOMMENDATIONS_STALE_TIME = 6 * 60 * 60 * 1000;

export const recommendationKeys = {
  all: ['recommendations'] as const,
  mine: () => [...recommendationKeys.all, 'me'] as const,
  details: (externalId: number, source?: string) =>
    [...recommendationKeys.all, 'details', source ?? 'auto', externalId] as const,
};

export async function fetchRecommendations(refresh = false): Promise<RecommendationCategory[]> {
  const response = await api.get<RecommendationCategory[]>('/users/me/recommendations', {
    params: refresh ? { refresh: true } : undefined,
  });
  return response.data;
}

export const recommendationsQuery = () => queryOptions({
  queryKey: recommendationKeys.mine(),
  queryFn: () => fetchRecommendations(false),
  staleTime: RECOMMENDATIONS_STALE_TIME,
  gcTime: 6 * 60 * 60 * 1000,
});

export const recommendationDetailsQuery = (externalId: number | null, source?: string) => queryOptions({
  queryKey: recommendationKeys.details(externalId ?? 0, source),
  queryFn: async () => (
    await api.get<RecommendationGameDetails>(`/users/me/recommendations/game-details/${externalId}`, {
      params: source && source !== 'catalog' ? { source } : undefined,
    })
  ).data,
  enabled: externalId !== null,
  staleTime: 60 * 60_000,
});
