import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  Gamepad2,
  Monitor,
  SlidersHorizontal,
  Star,
  Store,
  Trophy,
} from 'lucide-react';
import ReviewMarkdown from '@/components/GameEditModal/ReviewMarkdown';
import { Loader, Modal } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import api from '@/services/api';
import { getBestGameCover } from '@/services/media';
import type {
  LibraryGame,
  UserGameAchievement,
  UserGameReview,
  UserGameSession,
} from '@/types';
import { getStoreLabel } from '@/types/enums';
import styles from './Profile.module.css';

type DetailTab = 'details' | 'reviews' | 'sessions' | 'achievements';

interface Props {
  game: LibraryGame | null;
  canViewSessions: boolean;
  canViewAchievements: boolean;
  onClose: () => void;
}

const formatIsoDate = (value: string | null | undefined, locale: string) => {
  if (!value) return null;
  const parts = value.slice(0, 10).split('-');
  if (parts.length !== 3) return value;
  return locale === 'en' ? `${parts[1]}/${parts[2]}/${parts[0]}` : `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const formatMinutes = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}min`;
  if (h > 0) return `${h}h`;
  return `${m}min`;
};

interface AchievementsApiResponse {
  items: UserGameAchievement[];
  summary?: {
    total: number;
    unlocked: number;
    percent: number;
  };
}

export default function PublicGameDetailModal({
  game,
  canViewSessions,
  canViewAchievements,
  onClose,
}: Props) {
  const { locale, tr, translateStatus } = useI18n();
  const [activeTab, setActiveTab] = useState<DetailTab>('details');

  const reviewsQuery = useQuery({
    queryKey: ['public-game-reviews', game?.id],
    queryFn: async () => (await api.get<UserGameReview[]>(`/user-games/${game!.id}/reviews`)).data,
    enabled: Boolean(game) && activeTab === 'reviews',
  });

  const sessionsQuery = useQuery({
    queryKey: ['public-game-sessions', game?.id],
    queryFn: async () => (await api.get<UserGameSession[]>(`/user-games/${game!.id}/sessions`)).data,
    enabled: Boolean(game) && canViewSessions && activeTab === 'sessions',
  });

  const achievementsQuery = useQuery({
    queryKey: ['public-game-achievements', game?.id],
    queryFn: async () =>
      (
        await api.get<AchievementsApiResponse | UserGameAchievement[]>(
          `/user-games/${game!.id}/achievements`,
        )
      ).data,
    enabled: Boolean(game) && canViewAchievements && activeTab === 'achievements',
  });

  if (!game) return null;

  const cover = getBestGameCover(game);
  const rawAch = achievementsQuery.data;
  const achievements: UserGameAchievement[] = Array.isArray(rawAch)
    ? rawAch
    : Array.isArray(rawAch?.items)
      ? rawAch.items
      : [];
  const unlockedCount = achievements.filter((a) => a.is_unlocked).length;
  const achPercent = achievements.length > 0 ? Math.round((unlockedCount / achievements.length) * 100) : 0;

  return (
    <Modal open onClose={onClose} maxWidth="660px" showCloseButton>
      <div className={styles.publicModalContainer}>
        <div className={styles.publicModalHeader}>
          {cover ? (
            <img src={cover} alt={game.title} className={styles.publicModalCover} />
          ) : (
            <div className={styles.publicModalCoverFallback}>{tr('Sem capa', 'No cover')}</div>
          )}
          <div className={styles.publicModalTitleArea}>
            <h3 className={styles.publicModalTitle}>{game.title}</h3>
            {game.release_year && <span className={styles.publicModalYear}>{game.release_year}</span>}
            <div className={styles.publicModalBadges}>
              <span className={styles.publicBadge}>{translateStatus(game.status)}</span>
              {game.rating !== null && (
                <span className={styles.publicBadge}>
                  <Star aria-hidden="true" size={12} /> {game.rating.toFixed(1)}/10
                </span>
              )}
              {game.hours_played !== null && game.hours_played !== undefined && (
                <span className={styles.publicBadge}>
                  <Clock3 aria-hidden="true" size={12} /> {game.hours_played}h
                </span>
              )}
            </div>
          </div>
        </div>

        <div className={styles.publicModalTabs} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'details'}
            className={`${styles.publicModalTabBtn} ${activeTab === 'details' ? styles.publicModalTabActive : ''}`}
            onClick={() => setActiveTab('details')}
          >
            <SlidersHorizontal aria-hidden="true" size={14} /> {tr('Detalhes', 'Details')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reviews'}
            className={`${styles.publicModalTabBtn} ${activeTab === 'reviews' ? styles.publicModalTabActive : ''}`}
            onClick={() => setActiveTab('reviews')}
          >
            <Star aria-hidden="true" size={14} /> {tr('Avaliações', 'Reviews')}
          </button>
          {canViewSessions && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sessions'}
              className={`${styles.publicModalTabBtn} ${activeTab === 'sessions' ? styles.publicModalTabActive : ''}`}
              onClick={() => setActiveTab('sessions')}
            >
              <BookOpen aria-hidden="true" size={14} /> {tr('Sessões', 'Sessions')}
            </button>
          )}
          {canViewAchievements && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'achievements'}
              className={`${styles.publicModalTabBtn} ${activeTab === 'achievements' ? styles.publicModalTabActive : ''}`}
              onClick={() => setActiveTab('achievements')}
            >
              <Trophy aria-hidden="true" size={14} /> {tr('Conquistas', 'Achievements')}
            </button>
          )}
        </div>

        <div className={`${styles.publicModalBody} scrollbar-visualmemory`}>
          {activeTab === 'details' && (
            <div className={styles.publicDetailsGrid}>
              <div className={styles.publicDetailRow}>
                <Store aria-hidden="true" size={15} />
                <span>
                  <strong>{tr('Loja:', 'Store:')}</strong>{' '}
                  {game.store ? translateStatus(getStoreLabel(game.store)) : tr('Não informada', 'Not set')}
                </span>
              </div>
              {game.acquired_at && (
                <div className={styles.publicDetailRow}>
                  <CalendarDays aria-hidden="true" size={15} />
                  <span>
                    <strong>{tr('Adquirido em:', 'Acquired on:')}</strong>{' '}
                    {formatIsoDate(game.acquired_at, locale)}
                  </span>
                </div>
              )}
              {game.started_at && (
                <div className={styles.publicDetailRow}>
                  <CalendarDays aria-hidden="true" size={15} />
                  <span>
                    <strong>{tr('Iniciado em:', 'Started on:')}</strong>{' '}
                    {formatIsoDate(game.started_at, locale)}
                  </span>
                </div>
              )}
              {game.finished_at && (
                <div className={styles.publicDetailRow}>
                  <CalendarDays aria-hidden="true" size={15} />
                  <span>
                    <strong>{tr('Concluído em:', 'Completed on:')}</strong>{' '}
                    {formatIsoDate(game.finished_at, locale)}
                  </span>
                </div>
              )}
              {game.platinum_at && (
                <div className={styles.publicDetailRow}>
                  <Trophy aria-hidden="true" size={15} />
                  <span>
                    <strong>{tr('Platinado em:', 'Platinized on:')}</strong>{' '}
                    {formatIsoDate(game.platinum_at, locale)}
                  </span>
                </div>
              )}
              {game.platforms.length > 0 && (
                <div className={styles.publicDetailRow}>
                  <Monitor aria-hidden="true" size={15} />
                  <span>
                    <strong>{tr('Plataformas:', 'Platforms:')}</strong> {game.platforms.join(', ')}
                  </span>
                </div>
              )}
              {game.genres.length > 0 && (
                <div className={styles.publicDetailRow}>
                  <Gamepad2 aria-hidden="true" size={15} />
                  <span>
                    <strong>{tr('Gêneros:', 'Genres:')}</strong> {game.genres.join(', ')}
                  </span>
                </div>
              )}
            </div>
          )}

          {activeTab === 'reviews' && (
            reviewsQuery.isPending ? (
              <Loader message={tr('Carregando avaliações...', 'Loading reviews...')} minHeight="140px" />
            ) : (reviewsQuery.data ?? []).length === 0 ? (
              <p className={styles.emptyText}>{tr('Nenhuma avaliação registrada.', 'No reviews logged.')}</p>
            ) : (
              <div className={styles.publicList}>
                {(reviewsQuery.data ?? []).map((review) => (
                  <div key={review.id} className={styles.publicListCard}>
                    <div className={styles.publicListCardHeader}>
                      <strong>
                        {review.rating !== null ? `★ ${review.rating.toFixed(1)}/10` : tr('Sem nota', 'No rating')}
                      </strong>
                      <span className={styles.publicListDate}>
                        {new Date(review.created_at).toLocaleDateString(locale)}
                      </span>
                    </div>
                    {review.notes && <ReviewMarkdown markdown={review.notes} />}
                  </div>
                ))}
              </div>
            )
          )}

          {activeTab === 'sessions' && canViewSessions && (
            sessionsQuery.isPending ? (
              <Loader message={tr('Carregando sessões...', 'Loading sessions...')} minHeight="140px" />
            ) : (sessionsQuery.data ?? []).length === 0 ? (
              <p className={styles.emptyText}>{tr('Nenhuma sessão registrada.', 'No sessions logged.')}</p>
            ) : (
              <div className={styles.publicList}>
                {(sessionsQuery.data ?? []).map((session) => (
                  <div key={session.id} className={styles.publicListCard}>
                    <div className={styles.publicListCardHeader}>
                      <strong>{formatIsoDate(session.played_on, locale)}</strong>
                      <span className={styles.publicListDate}>
                        {formatMinutes(session.duration_minutes)}
                      </span>
                    </div>
                    {session.notes && <ReviewMarkdown markdown={session.notes} />}
                  </div>
                ))}
              </div>
            )
          )}

          {activeTab === 'achievements' && canViewAchievements && (
            achievementsQuery.isPending ? (
              <Loader message={tr('Carregando conquistas...', 'Loading achievements...')} minHeight="140px" />
            ) : achievements.length === 0 ? (
              <p className={styles.emptyText}>{tr('Nenhuma conquista cadastrada.', 'No achievements added.')}</p>
            ) : (
              <div className={styles.publicList}>
                <div className={styles.publicAchSummary}>
                  <strong>
                    {unlockedCount}/{achievements.length} ({achPercent}%)
                  </strong>
                  <div className={styles.progressBarBg}>
                    <div
                      className={styles.progressBarFill}
                      style={{ width: `${achPercent}%`, backgroundColor: 'var(--primary)' }}
                    />
                  </div>
                </div>
                {achievements.map((ach) => (
                  <div
                    key={ach.id}
                    className={`${styles.publicAchItem} ${ach.is_unlocked ? styles.publicAchUnlocked : ''}`}
                  >
                    <span className={styles.publicAchCheck} aria-hidden="true">
                      {ach.is_unlocked && <Check size={12} />}
                    </span>
                    <div className={styles.publicAchInfo}>
                      <strong>{ach.name}</strong>
                      {ach.description && <p>{ach.description}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </Modal>
  );
}
