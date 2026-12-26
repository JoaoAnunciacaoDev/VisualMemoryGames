import { useCallback, useMemo, useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { addGameToLibrary as addGameToLibraryMutation } from '@/features/games/mutations';
import { infiniteGameSearchQuery } from '@/features/games/queries';
import { appendGameToLibraryCache, libraryKeys } from '@/features/library/queries';
import type { GameResult } from '@/types';

const getSearchError = (error: unknown) => {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === 'string'
    ? detail
    : 'Não foi possível comunicar com o serviço de busca de jogos. Tente novamente mais tarde.';
};

const getGameKey = (game: GameResult) =>
  `${game.source ?? 'catalog'}:${game.external_id ?? 'no-id'}:${game.title.trim().toLowerCase()}`;

export function useGameSearch() {
  const queryClient = useQueryClient();
  const [currentQuery, setCurrentQuery] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [addingKeys, setAddingKeys] = useState<Set<string>>(() => new Set());
  const searchQuery = useInfiniteQuery(infiniteGameSearchQuery(currentQuery));
  const addMutation = useMutation({
    mutationFn: addGameToLibraryMutation,
    onMutate: (game) => {
      const key = getGameKey(game);
      setAddingKeys((current) => {
        const next = new Set(current);
        next.add(key);
        return next;
      });
      return { key };
    },
    onSuccess: (addedGame) => {
      if (addedGame) {
        appendGameToLibraryCache(queryClient, addedGame);
      } else {
        void queryClient.invalidateQueries({ queryKey: libraryKeys.mine() });
      }
    },
    onSettled: (_data, _error, _game, context) => {
      if (!context?.key) return;
      setAddingKeys((current) => {
        if (!current.has(context.key)) return current;
        const next = new Set(current);
        next.delete(context.key);
        return next;
      });
    },
  });

  const searchResults = useMemo(() => {
    const uniqueResults = new Map<string, GameResult>();
    for (const game of searchQuery.data?.pages.flatMap((page) => page.items) ?? []) {
      uniqueResults.set(getGameKey(game), game);
    }
    return [...uniqueResults.values()];
  }, [searchQuery.data]);

  const isGameAdding = useCallback(
    (game: GameResult | null) => (game ? addingKeys.has(getGameKey(game)) : false),
    [addingKeys],
  );

  const searchGames = async (query: string) => {
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < 3) return;
    setHasSearched(true);
    if (normalizedQuery === currentQuery) {
      await searchQuery.refetch();
      return;
    }
    setCurrentQuery(normalizedQuery);
  };

  const clearResults = () => {
    setCurrentQuery('');
    setHasSearched(false);
  };

  return {
    searchResults,
    isSearching: currentQuery.length >= 3 && searchQuery.isPending,
    isLoadingMore: searchQuery.isFetchingNextPage,
    hasSearched,
    hasMore: searchQuery.hasNextPage,
    isAdding: addingKeys.size > 0 || addMutation.isPending,
    isGameAdding,
    error: searchQuery.isError ? getSearchError(searchQuery.error) : null,
    searchGames,
    loadMore: async () => {
      if (searchQuery.hasNextPage && !searchQuery.isFetchingNextPage) {
        await searchQuery.fetchNextPage();
      }
    },
    clearResults,
    addGameToLibrary: (game: GameResult) => addMutation.mutateAsync(game),
  };
}
