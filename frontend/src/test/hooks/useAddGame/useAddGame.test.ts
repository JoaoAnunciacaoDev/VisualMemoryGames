import { describe, it, expect, vi, beforeEach } from 'vitest';
import { addGameToLibrary } from '@/hooks/useAddGame';
import api from '@/services/api';
import type { GameResult } from '@/types';

vi.mock('@/services/api', () => ({
  default: {
    post: vi.fn(),
  },
}));

const mockGame: GameResult = {
  external_id: 9999,
  title: 'Hollow Knight',
  cover_url: 'https://example.com/hollow_knight.jpg',
  release_year: 2017,
  platforms: ['PC', 'Nintendo Switch'],
  genres: ['Metroidvania', 'Action'],
};

describe('addGameToLibrary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deve registar o jogo no catálogo e adicionar à biblioteca em uma única chamada', async () => {
    const createdLibraryGame = {
      id: 'ug-123',
      user_id: 'user-1',
      game_id: 'game-id-123',
      ...mockGame,
      rating: null,
      status: 'Na biblioteca',
      started_at: null,
      finished_at: null,
      acquired_at: null,
      platinum_at: null,
      hours_played: null,
      store: null,
      custom_cover_url: null,
      favorite: false,
      notes: null,
      is_manual: false,
    };
    vi.mocked(api.post).mockResolvedValueOnce({ data: createdLibraryGame });

    const result = await addGameToLibrary(mockGame);

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith('/user-games/from-catalog', mockGame);
    expect(result).toEqual(createdLibraryGame);
  });

  it('deve propagar o erro se a adição falhar', async () => {
    const error = new Error('Erro ao registar jogo');
    vi.mocked(api.post).mockRejectedValue(error);

    await expect(addGameToLibrary(mockGame)).rejects.toThrow('Erro ao registar jogo');
    expect(api.post).toHaveBeenCalledTimes(1);
  });
});
