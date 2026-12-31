import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import LibraryCard from '@/components/LibraryCard/LibraryCard';
import { Input, Loader } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import { getBestGameCover } from '@/services/media';
import type { LibraryGame } from '@/types';
import { getStoreLabel } from '@/types/enums';
import PublicGameDetailModal from './PublicGameDetailModal';
import styles from './Profile.module.css';

interface Props {
  username: string;
  games: LibraryGame[];
  loading: boolean;
  canViewSessions: boolean;
  canViewAchievements: boolean;
}

const STATUS_OPTIONS = [
  'Todos',
  'Jogando',
  'Zerado',
  'Platinado',
  'Quero Jogar',
  'Em Espera',
  'Abandonado',
  'Na biblioteca',
];

export default function ProfileLibraryTab({
  username,
  games,
  loading,
  canViewSessions,
  canViewAchievements,
}: Props) {
  const { tr, translateStatus } = useI18n();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [storeFilter, setStoreFilter] = useState('Todas');
  const [selectedGame, setSelectedGame] = useState<LibraryGame | null>(null);

  const storeOptions = useMemo(() => {
    const unique = new Set<string>();
    games.forEach((g) => {
      if (g.store) unique.add(getStoreLabel(g.store));
    });
    return ['Todas', ...Array.from(unique).sort()];
  }, [games]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return games.filter((game) => {
      if (q && !game.title.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'Todos' && game.status !== statusFilter) return false;
      if (storeFilter !== 'Todas') {
        const label = game.store ? getStoreLabel(game.store) : '';
        if (label !== storeFilter) return false;
      }
      return true;
    });
  }, [games, search, statusFilter, storeFilter]);

  if (loading) {
    return (
      <Loader
        message={tr(
          `Carregando biblioteca de ${username}...`,
          `Loading ${username}'s library...`,
        )}
      />
    );
  }

  return (
    <section className={styles.publicLibrarySection}>
      <div className={styles.publicLibraryFilters}>
        <div className={styles.publicFilterFieldSearch}>
          <label className={styles.publicFilterLabel} htmlFor="public-lib-search">
            {tr('PESQUISAR', 'SEARCH')}
          </label>
          <div className={styles.publicSearchBox}>
            <Search aria-hidden="true" size={16} className={styles.publicSearchIcon} />
            <Input
              id="public-lib-search"
              type="text"
              placeholder={tr(
                `Pesquisar na biblioteca de ${username}...`,
                `Search ${username}'s library...`,
              )}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.publicSearchInput}
              aria-label={tr('Pesquisar jogos', 'Search games')}
            />
          </div>
        </div>
        <div className={styles.publicFilterField}>
          <label className={styles.publicFilterLabel} htmlFor="public-lib-status">
            {tr('STATUS', 'STATUS')}
          </label>
          <select
            id="public-lib-status"
            className={styles.boardSelect}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label={tr('Filtrar por status', 'Filter by status')}
          >
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {translateStatus(status)}
              </option>
            ))}
          </select>
        </div>
        {storeOptions.length > 1 && (
          <div className={styles.publicFilterField}>
            <label className={styles.publicFilterLabel} htmlFor="public-lib-store">
              {tr('LOJA', 'STORE')}
            </label>
            <select
              id="public-lib-store"
              className={styles.boardSelect}
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              aria-label={tr('Filtrar por loja', 'Filter by store')}
            >
              {storeOptions.map((store) => (
                <option key={store} value={store}>
                  {translateStatus(store)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <p className={styles.publicLibraryCount}>
        {filtered.length} {filtered.length === 1 ? tr('jogo', 'game') : tr('jogos', 'games')}
      </p>

      {filtered.length === 0 ? (
        <div className={styles.emptyText}>
          {games.length === 0
            ? tr('Esta biblioteca ainda não possui jogos.', 'This library has no games yet.')
            : tr('Nenhum jogo encontrado com os filtros aplicados.', 'No games match the active filters.')}
        </div>
      ) : (
        <div className={styles.publicLibraryGrid}>
          {filtered.map((game) => (
            <LibraryCard
              key={game.id}
              title={game.title}
              coverUrl={getBestGameCover(game)}
              status={game.status}
              rating={game.rating}
              startedAt={game.started_at}
              finishedAt={game.finished_at}
              platinumAt={game.platinum_at}
              store={game.store}
              favorite={game.favorite}
              onClick={() => setSelectedGame(game)}
            />
          ))}
        </div>
      )}

      <PublicGameDetailModal
        key={selectedGame?.id ?? 'closed'}
        game={selectedGame}
        canViewSessions={canViewSessions}
        canViewAchievements={canViewAchievements}
        onClose={() => setSelectedGame(null)}
      />
    </section>
  );
}
