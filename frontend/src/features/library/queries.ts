import {
  infiniteQueryOptions,
  queryOptions,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import api from '@/services/api';
import { fetchAllPages } from '@/services/pagination';
import type { LibraryGame } from '@/types';

const LIBRARY_PAGE_SIZE = 100;
const MAX_LIBRARY_ITEMS = 10_000;
export const LIBRARY_STALE_TIME = 30 * 60 * 1000;

export const libraryKeys = {
  all: ['library'] as const,
  mine: () => [...libraryKeys.all, 'me'] as const,
  minePages: (userId: string) => [...libraryKeys.mine(), 'pages', userId] as const,
};

export const myLibraryQuery = () => queryOptions({
  queryKey: libraryKeys.mine(),
  queryFn: () => fetchAllPages<LibraryGame>('/user-games/me'),
});

export const myLibraryPagesQuery = (userId: string) => infiniteQueryOptions({
  queryKey: libraryKeys.minePages(userId),
  queryFn: async ({ pageParam }) => (
    await api.get<LibraryGame[]>('/user-games/me', {
      params: { offset: pageParam, limit: LIBRARY_PAGE_SIZE },
    })
  ).data,
  initialPageParam: 0,
  getNextPageParam: (lastPage, _pages, lastPageOffset) => {
    const nextOffset = lastPageOffset + lastPage.length;
    return lastPage.length === LIBRARY_PAGE_SIZE && nextOffset < MAX_LIBRARY_ITEMS
      ? nextOffset
      : undefined;
  },
  staleTime: LIBRARY_STALE_TIME,
  gcTime: 6 * 60 * 60 * 1000,
});

export function appendGameToLibraryCache(queryClient: QueryClient, newGame: LibraryGame) {
  const matched = queryClient.getQueriesData<InfiniteData<LibraryGame[]> | LibraryGame[]>({
    queryKey: libraryKeys.mine(),
  });

  for (const [queryKey, data] of matched) {
    if (!data) continue;
    if (Array.isArray(data)) {
      if (data.some((item) => item.id === newGame.id || item.game_id === newGame.game_id)) {
        continue;
      }
      queryClient.setQueryData<LibraryGame[]>(queryKey, [...data, newGame]);
      continue;
    }
    if ('pages' in data && Array.isArray(data.pages)) {
      const alreadyPresent = data.pages.some((page) =>
        page.some((item) => item.id === newGame.id || item.game_id === newGame.game_id),
      );
      if (alreadyPresent) continue;
      const nextPages = data.pages.length > 0
        ? [...data.pages.slice(0, -1), [...data.pages[data.pages.length - 1], newGame]]
        : [[newGame]];
      queryClient.setQueryData<InfiniteData<LibraryGame[]>>(queryKey, {
        ...data,
        pages: nextPages,
      });
    }
  }
}

export function patchGameInLibraryCache(
  queryClient: QueryClient,
  userGameId: string,
  patch: Partial<LibraryGame>,
) {
  const matched = queryClient.getQueriesData<InfiniteData<LibraryGame[]> | LibraryGame[]>({
    queryKey: libraryKeys.mine(),
  });

  for (const [queryKey, data] of matched) {
    if (!data) continue;
    if (Array.isArray(data)) {
      queryClient.setQueryData<LibraryGame[]>(
        queryKey,
        data.map((item) => (item.id === userGameId ? { ...item, ...patch } : item)),
      );
      continue;
    }
    if ('pages' in data && Array.isArray(data.pages)) {
      queryClient.setQueryData<InfiniteData<LibraryGame[]>>(queryKey, {
        ...data,
        pages: data.pages.map((page) =>
          page.map((item) => (item.id === userGameId ? { ...item, ...patch } : item)),
        ),
      });
    }
  }
}

export function removeGameFromLibraryCache(queryClient: QueryClient, userGameId: string) {
  const matched = queryClient.getQueriesData<InfiniteData<LibraryGame[]> | LibraryGame[]>({
    queryKey: libraryKeys.mine(),
  });

  for (const [queryKey, data] of matched) {
    if (!data) continue;
    if (Array.isArray(data)) {
      queryClient.setQueryData<LibraryGame[]>(
        queryKey,
        data.filter((item) => item.id !== userGameId),
      );
      continue;
    }
    if ('pages' in data && Array.isArray(data.pages)) {
      queryClient.setQueryData<InfiniteData<LibraryGame[]>>(queryKey, {
        ...data,
        pages: data.pages.map((page) => page.filter((item) => item.id !== userGameId)),
      });
    }
  }
}
