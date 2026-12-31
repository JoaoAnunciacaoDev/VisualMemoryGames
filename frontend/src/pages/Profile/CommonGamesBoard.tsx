import { ChevronDown, ChevronRight, Star, Users } from 'lucide-react';
import { Card } from '@/components/Shared';
import type { CommonGameItem } from '@/features/profile/queries';
import { useI18n } from '@/i18n/useI18n';
import { getBestGameCover } from '@/services/media';
import styles from './Profile.module.css';

interface Props {
  targetUsername: string;
  games: CommonGameItem[];
  collapsed: boolean;
  onToggle: () => void;
}

export default function CommonGamesBoard({ targetUsername, games, collapsed, onToggle }: Props) {
  const { tr, translateStatus } = useI18n();

  return (
    <section className={styles.boardSection}>
      <Card className={styles.boardCard}>
        <div className={styles.boardHeader}>
          <button
            type="button"
            className={styles.boardToggleButton}
            onClick={onToggle}
            aria-expanded={!collapsed}
          >
            <span className={styles.collapseIcon}>
              {collapsed ? (
                <ChevronRight aria-hidden="true" size={16} />
              ) : (
                <ChevronDown aria-hidden="true" size={16} />
              )}
            </span>
            <h3 className={styles.boardTitle}>
              <Users aria-hidden="true" size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {tr('Jogos em Comum', 'Games in Common')}
            </h3>
          </button>
          <span className={styles.boardCountLabel}>
            {games.length} {games.length === 1 ? tr('jogo', 'game') : tr('jogos', 'games')}
          </span>
        </div>

        {!collapsed && (
          <div className={styles.boardContent}>
            {games.length === 0 ? (
              <p className={styles.boardEmptyText}>
                {tr(
                  `Você e ${targetUsername} ainda não têm jogos em comum.`,
                  `You and ${targetUsername} don't have any games in common yet.`,
                )}
              </p>
            ) : (
              <div className={styles.boardGamesGrid}>
                {games.map((game) => {
                  const cover = getBestGameCover({ cover_url: game.cover_url });
                  return (
                    <div key={game.game_id} className={styles.boardGameMiniCard}>
                      {cover ? (
                        <img src={cover} alt={game.title} className={styles.boardGameCover} />
                      ) : (
                        <div className={styles.boardGameCoverPlaceholder}>
                          <span>{tr('Sem capa', 'No cover')}</span>
                        </div>
                      )}
                      <div className={styles.boardGameDetails}>
                        <span className={styles.boardGameTitle} title={game.title}>
                          {game.title}
                        </span>
                        <span className={styles.commonGameRow}>
                          <strong>{targetUsername}:</strong> {translateStatus(game.target_status)}
                          {game.target_rating !== null && (
                            <>
                              {' • '}
                              <Star aria-hidden="true" size={11} style={{ verticalAlign: 'middle' }} />{' '}
                              {game.target_rating}/10
                            </>
                          )}
                        </span>
                        <span className={styles.commonGameRow}>
                          <strong>{tr('Você', 'You')}:</strong> {translateStatus(game.my_status)}
                          {game.my_rating !== null && (
                            <>
                              {' • '}
                              <Star aria-hidden="true" size={11} style={{ verticalAlign: 'middle' }} />{' '}
                              {game.my_rating}/10
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </Card>
    </section>
  );
}
