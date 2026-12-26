import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RecommendationCard from '@/components/RecommendationCarousel/RecommendationCard';
import api from '@/services/api';
import { TestQueryProvider } from '@/test/TestRouter';

vi.mock('@/services/api', () => ({
  default: {
    post: vi.fn(),
  },
}));

describe('RecommendationCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renderiza iframe do YouTube, links reais de lojas e permite adicionar à biblioteca', async () => {
    const user = userEvent.setup();
    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        id: 'ug-99',
        game_id: 'g-99',
        external_id: 14593,
        title: 'Hollow Knight',
        cover_url: 'https://images.igdb.com/hk.jpg',
        release_year: 2017,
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
        platforms: ['PC'],
        genres: ['Adventure'],
      },
    });

    render(
      <TestQueryProvider>
        <RecommendationCard
          game={{
            id: 'igdb-14593',
            external_id: 14593,
            title: 'Hollow Knight',
            cover_url: 'https://images.igdb.com/hk.jpg',
            igdb_url: 'https://www.igdb.com/games/hollow-knight',
            release_year: 2017,
            genres: ['Adventure'],
            platforms: ['PC'],
            rating: 9.2,
            source: 'igdb',
          }}
          details={{
            synopsis: 'Explore Hallownest.',
            genres: ['Adventure', 'Indie'],
            igdb_url: 'https://www.igdb.com/games/hollow-knight',
            trailer_youtube_id: 'UAO2urG23S4',
            trailer_url: 'https://www.youtube.com/watch?v=UAO2urG23S4',
            rating: 9.2,
            stores: [
              { id: 1, name: 'Steam', url: 'https://store.steampowered.com/app/367520' },
              { id: 2, name: 'GOG', url: 'https://www.gog.com/game/hollow_knight' },
            ],
          }}
          expanded
          loading={false}
          cardRef={vi.fn()}
          onToggle={vi.fn()}
          onClose={vi.fn()}
        />
      </TestQueryProvider>,
    );

    const iframe = screen.getByTitle('Trailer de Hollow Knight');
    expect(iframe).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/UAO2urG23S4?autoplay=1&mute=1&rel=0',
    );
    expect(screen.getByText('9.2 / 10')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Steam' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'GOG' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Adicionar à Biblioteca/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/user-games/from-catalog',
        expect.objectContaining({
          external_id: 14593,
          source: 'igdb',
          title: 'Hollow Knight',
        }),
      );
    });
    expect(await screen.findByRole('button', { name: /Adicionado/i })).toBeDisabled();
  });
});
