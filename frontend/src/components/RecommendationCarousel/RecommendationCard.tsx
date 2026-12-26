import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ExternalLink, Plus, Star, X } from 'lucide-react';
import { Button } from '@/components/Shared';
import { addGameToLibrary } from '@/features/games/mutations';
import { appendGameToLibraryCache } from '@/features/library/queries';
import type {
  RecommendationGame,
  RecommendationGameDetails,
} from '@/features/recommendations/queries';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import styles from './RecommendationCarousel.module.css';

interface Props {
  game: RecommendationGame;
  details?: RecommendationGameDetails;
  expanded: boolean;
  loading: boolean;
  cardRef: (element: HTMLDivElement | null) => void;
  onToggle: () => void;
  onClose: () => void;
}

const openExternalLink = (url: string) =>
  window.open(url, '_blank', 'noopener,noreferrer');

function extractYoutubeId(details?: RecommendationGameDetails): string | null {
  if (details?.trailer_youtube_id) return details.trailer_youtube_id;
  if (!details?.trailer_url) return null;
  const match = details.trailer_url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return match?.[1] ?? null;
}

function isDirectVideoUrl(url?: string | null): boolean {
  if (!url) return false;
  return /\.(mp4|webm|ogg)(\?|$)/i.test(url);
}

export default function RecommendationCard({
  game,
  details,
  expanded,
  loading,
  cardRef,
  onToggle,
  onClose,
}: Props) {
  const { showToast } = useToast();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [added, setAdded] = useState(false);

  const addMutation = useMutation({
    mutationFn: () =>
      addGameToLibrary({
        external_id: game.external_id,
        source: game.source,
        title: game.title,
        cover_url: game.cover_url,
        release_year: game.release_year,
        platforms: game.platforms ?? [],
        genres: details?.genres?.length ? details.genres : (game.genres ?? []),
      }),
    onSuccess: (createdGame) => {
      if (createdGame) {
        appendGameToLibraryCache(queryClient, createdGame);
      }
      setAdded(true);
      showToast(`${game.title} adicionado à biblioteca!`, 'success');
    },
    onError: (error) => {
      const status =
        typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { status?: number } }).response?.status
          : undefined;
      if (status === 400) {
        setAdded(true);
        showToast('Este jogo já está na sua biblioteca.', 'info');
      } else {
        showToast('Erro ao adicionar jogo à biblioteca.', 'error');
      }
    },
  });

  const youtubeId = extractYoutubeId(details);
  const directVideo = !youtubeId && isDirectVideoUrl(details?.trailer_url);
  const igdbUrl =
    details?.igdb_url
    || game.igdb_url
    || (game.source === 'igdb' ? `https://www.igdb.com/search?q=${encodeURIComponent(game.title)}` : null);
  const providerUrl =
    igdbUrl ?? (game.source === 'rawg' ? `https://rawg.io/games/${game.external_id}` : null);
  const providerLabel = game.source === 'rawg' && !igdbUrl ? t('rec.viewRawg') : t('rec.viewIgdb');

  const displayRating = details?.rating ?? game.rating ?? null;
  const displayGenres = details?.genres?.length ? details.genres : (game.genres ?? []);

  return (
    <article
      ref={cardRef}
      className={`${styles.card} ${expanded ? styles.expanded : ''}`}
      onClick={onToggle}
      role={expanded ? undefined : 'button'}
      tabIndex={expanded ? undefined : 0}
      aria-expanded={expanded ? undefined : false}
      onKeyDown={(event) => {
        if (!expanded && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onToggle();
        }
      }}
    >
      <div className={styles.mediaContainer}>
        {expanded && youtubeId ? (
          <iframe
            className={styles.videoPlayer}
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=1&rel=0`}
            title={`Trailer de ${game.title}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : expanded && directVideo && details?.trailer_url ? (
          <video
            className={styles.videoPlayer}
            src={details.trailer_url}
            autoPlay
            controls
            muted
          />
        ) : game.cover_url ? (
          <img src={game.cover_url} alt={game.title} className={styles.coverImage} />
        ) : (
          <div className={styles.coverFallback}>Sem Imagem</div>
        )}
        {expanded && (
          <button
            type="button"
            className={styles.closeButton}
            onClick={(event) => {
              event.stopPropagation();
              onClose();
            }}
            aria-label="Fechar detalhes"
          >
            <X aria-hidden="true" size={18} />
          </button>
        )}
      </div>

      <div className={styles.cardContent}>
        <h4 className={styles.title}>{game.title}</h4>
        <div className={styles.year}>{game.release_year || t('rec.unknownYear')}</div>

        {expanded && (
          <div className={styles.details} onClick={(event) => event.stopPropagation()}>
            {loading ? (
              <div className={styles.loader} aria-label="Carregando detalhes" />
            ) : (
              <>
                {displayRating !== null && (
                  <div className={styles.rating}>
                    <Star aria-hidden="true" size={16} />{' '}
                    {displayRating.toFixed(1)} / 10
                  </div>
                )}
                {displayGenres.length > 0 && (
                  <div className={styles.genres}>
                    {displayGenres.map((genre) => (
                      <span key={genre} className={styles.genreTag}>{genre}</span>
                    ))}
                  </div>
                )}
                <div className={`${styles.synopsis} scrollbar-visualmemory`}>
                  {details?.synopsis || t('rec.noSynopsis')}
                </div>
                <div className={styles.links}>
                  <Button
                    variant={added ? 'success' : 'primary'}
                    disabled={addMutation.isPending || added}
                    onClick={() => addMutation.mutate()}
                  >
                    {added ? (
                      <>
                        <Check aria-hidden="true" size={15} /> {t('rec.added')}
                      </>
                    ) : addMutation.isPending ? (
                      t('library.adding')
                    ) : (
                      <>
                        <Plus aria-hidden="true" size={15} /> {t('library.add')}
                      </>
                    )}
                  </Button>
                  {providerUrl && (
                    <Button variant="ghost" onClick={() => openExternalLink(providerUrl)}>
                      <ExternalLink aria-hidden="true" size={14} /> {providerLabel}
                    </Button>
                  )}
                  {details?.trailer_url && (
                    <Button variant="ghost" onClick={() => openExternalLink(details.trailer_url!)}>
                      {t('rec.openYoutube')}
                    </Button>
                  )}
                  {details?.stores && details.stores.length > 0 && (
                    <div className={styles.storeLinks}>
                      {details.stores.map((store) => (
                        <Button
                          key={store.id}
                          variant="ghost"
                          onClick={() => openExternalLink(store.url)}
                        >
                          {store.name}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
