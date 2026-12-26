import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GameEditModal from '@/components/GameEditModal/GameEditModal';
import { useGameEditForm } from '@/hooks/useGameEditForm';
import api from '@/services/api';
import type { LibraryGame } from '@/types';
import { TestQueryProvider } from '@/test/TestRouter';

vi.mock('@/hooks/useGameEditForm');
vi.mock('@/hooks/useConfirmAction', () => ({
  useConfirmAction: () => ({ isOpen: false, open: vi.fn(), close: vi.fn() }),
}));
vi.mock('@/components/RatingStars/RatingStars', () => ({
  default: ({ value }: { value: number | null }) => <div data-testid="rating-stars">Rating: {value}</div>,
}));
vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    put: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

const mockGame: LibraryGame = {
  id: 'ug-1', game_id: 'game-1', external_id: 100, title: 'Zelda Breath of the Wild',
  cover_url: 'https://example.com/zelda.jpg', custom_cover_url: null, release_year: 2017,
  status: 'Zerado', rating: 9, favorite: false, hours_played: 50, store: 'Steam',
  acquired_at: '2023-01-15', started_at: '2023-02-01', finished_at: '2023-06-20',
  platinum_at: null, notes: 'Jogo incrível!', is_manual: false, platforms: ['Nintendo Switch'],
  genres: ['Action', 'Adventure'],
};

const baseForm = {
  form: {
    status: 'Zerado', rating: 9, favorite: false, hours_played: 50, store: 'Steam',
    acquired_at: '2023-01-15', started_at: '2023-02-01', finished_at: '2023-06-20',
    platinum_at: '', custom_cover_url: '', notes: 'Jogo incrível!',
  },
  coverFile: null,
  fileError: null,
  editTitle: 'Zelda Breath of the Wild',
  setEditTitle: vi.fn(),
  editReleaseYear: '2017',
  setEditReleaseYear: vi.fn(),
  editPlatforms: ['Nintendo Switch'],
  setEditPlatforms: vi.fn(),
  editGenres: ['Action', 'Adventure'],
  setEditGenres: vi.fn(),
  canReview: true,
  updateField: vi.fn(),
  handleStatusChange: vi.fn(),
  handleFileChange: vi.fn(),
  handleUrlChange: vi.fn(),
  clearCoverFile: vi.fn(),
  handleSave: vi.fn().mockResolvedValue({ status: 'Zerado', rating: 9 }),
  displayCover: 'https://example.com/zelda.jpg',
};

describe('GameEditModal', () => {
  const onSave = vi.fn();
  const onRemove = vi.fn();
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGameEditForm).mockReturnValue(baseForm);
  });

  function renderModal(game: LibraryGame = mockGame) {
    return render(
      <TestQueryProvider>
        <GameEditModal game={game} onSave={onSave} onRemove={onRemove} onClose={onClose} />
      </TestQueryProvider>,
    );
  }

  it('deve esconder campos de review quando status é Quero Jogar', () => {
    vi.mocked(useGameEditForm).mockReturnValue({
      ...baseForm,
      form: { ...baseForm.form, status: 'Quero Jogar', rating: null, finished_at: '', notes: '', platinum_at: '' },
      canReview: false,
    });
    renderModal({ ...mockGame, status: 'Quero Jogar' });

    expect(screen.queryByText('Data de início')).toBeNull();
    expect(screen.queryByText('Data de conclusão')).toBeNull();
    expect(screen.queryByText('Platinado em')).toBeNull();
    expect(screen.queryByText('Horas jogadas')).toBeNull();
    expect(screen.queryByTestId('rating-stars')).toBeNull();
    expect(screen.queryByText('Comentário')).toBeNull();
  });

  it('deve esconder campos de review quando status é Na biblioteca', () => {
    vi.mocked(useGameEditForm).mockReturnValue({
      ...baseForm,
      form: { ...baseForm.form, status: 'Na biblioteca', rating: null, finished_at: '', notes: '', platinum_at: '' },
      canReview: false,
    });
    renderModal({ ...mockGame, status: 'Na biblioteca' });

    expect(screen.queryByText('Data de início')).toBeNull();
    expect(screen.queryByText('Data de conclusão')).toBeNull();
    expect(screen.queryByText('Platinado em')).toBeNull();
    expect(screen.queryByText('Horas jogadas')).toBeNull();
    expect(screen.queryByTestId('rating-stars')).toBeNull();
    expect(screen.queryByText('Comentário')).toBeNull();
  });

  it('deve mostrar data de conclusão e platinado para status Platinado', () => {
    vi.mocked(useGameEditForm).mockReturnValue({
      ...baseForm,
      form: { ...baseForm.form, status: 'Platinado', platinum_at: '2023-07-01' },
    });
    renderModal({ ...mockGame, status: 'Platinado', platinum_at: '2023-07-01' });

    expect(screen.getByText('Data de conclusão')).toBeInTheDocument();
    expect(screen.getByText('Platinado em')).toBeInTheDocument();
  });

  it('deve mostrar campo de platinado apenas para status Platinado', () => {
    vi.mocked(useGameEditForm).mockReturnValue({
      ...baseForm,
      form: { ...baseForm.form, status: 'Platinado', platinum_at: '2023-07-01' },
    });
    renderModal({ ...mockGame, status: 'Platinado', platinum_at: '2023-07-01' });

    expect(screen.getByText('Platinado em')).toBeInTheDocument();
  });

  it('deve alternar para a aba Sessões e registrar uma nova sessão', async () => {
    const user = userEvent.setup();
    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        id: 'sess-1',
        user_game_id: 'ug-1',
        played_on: '2026-12-26',
        duration_minutes: 90,
        notes: 'Explorei a masmorra do deserto.',
        created_at: '2026-12-26T20:00:00',
        updated_at: '2026-12-26T20:00:00',
      },
    });

    renderModal();

    await user.click(screen.getByRole('tab', { name: /Sessões/i }));

    expect(screen.getByText('Registrar Nova Sessão')).toBeInTheDocument();

    await user.type(
      screen.getByPlaceholderText(/O que você fez nesta sessão/i),
      'Explorei a masmorra do deserto.',
    );
    await user.click(screen.getByRole('button', { name: 'Registrar Sessão' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/user-games/ug-1/sessions',
        expect.objectContaining({
          duration_minutes: 60,
          notes: 'Explorei a masmorra do deserto.',
        }),
      );
    });
  });

  it('deve exibir a aba Conquistas, filtrar e sugerir Platinado ao completar 100% do jogo base', async () => {
    const user = userEvent.setup();
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/achievements')) {
        return {
          data: {
            items: [
              {
                id: 'ach-1',
                user_game_id: 'ug-1',
                external_key: 'ACH_1',
                name: 'Final Principal',
                description: 'Zere a campanha.',
                icon_url: null,
                is_unlocked: true,
                unlocked_at: '2026-12-20T12:00:00',
                content_scope: 'base',
                dlc_name: null,
                play_mode: 'singleplayer',
                source: 'steam',
                created_at: '2026-12-20T12:00:00',
                updated_at: '2026-12-20T12:00:00',
              },
              {
                id: 'ach-2',
                user_game_id: 'ug-1',
                external_key: null,
                name: 'Chefe Co-op DLC',
                description: 'Vença em dupla.',
                icon_url: null,
                is_unlocked: false,
                unlocked_at: null,
                content_scope: 'dlc',
                dlc_name: 'Expansão',
                play_mode: 'coop',
                source: 'manual',
                created_at: '2026-12-20T12:00:00',
                updated_at: '2026-12-20T12:00:00',
              },
            ],
            summary: {
              total: 2,
              unlocked: 1,
              base_total: 1,
              base_unlocked: 1,
              dlc_total: 1,
              dlc_unlocked: 0,
            },
            steam_appid: 1245620,
          },
        };
      }
      return { data: [] };
    });

    renderModal();

    await user.click(screen.getByRole('tab', { name: /Conquistas/i }));

    expect(await screen.findByText('Final Principal')).toBeInTheDocument();
    expect(screen.getByText('Chefe Co-op DLC')).toBeInTheDocument();
    // Como base_unlocked === base_total (1/1) e status é 'Zerado', deve sugerir Platinado
    expect(screen.getByText(/Você completou 100% das conquistas do Jogo Base/i)).toBeInTheDocument();

    // Filtrar apenas Co-op
    await user.click(screen.getAllByRole('button', { name: 'Co-op' })[0]);
    expect(screen.queryByText('Final Principal')).toBeNull();
    expect(screen.getByText('Chefe Co-op DLC')).toBeInTheDocument();
  });
});
