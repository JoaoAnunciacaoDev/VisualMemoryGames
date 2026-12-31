import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import LibraryCard from '@/components/LibraryCard/LibraryCard';
import { getBestGameCover } from '@/services/media';
import type { LibraryGame } from '@/types';
import styles from './Library.module.css';

interface Props {
  games: LibraryGame[];
  onSelectGame: (game: LibraryGame) => void;
}

const INITIAL_RENDER_COUNT = 48;
const RENDER_CHUNK_SIZE = 48;

export default function LibraryGameGrid({ games, onSelectGame }: Props) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_RENDER_COUNT);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const clampedVisibleCount = Math.min(visibleCount, games.length);
  const hasMore = clampedVisibleCount < games.length;

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((current) => Math.min(games.length, current + RENDER_CHUNK_SIZE));
        }
      },
      { rootMargin: '600px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [games.length, hasMore]);

  const visibleGames = useMemo(
    () => (hasMore ? games.slice(0, clampedVisibleCount) : games),
    [clampedVisibleCount, games, hasMore],
  );

  const handleSelect = useCallback(
    (game: LibraryGame) => () => onSelectGame(game),
    [onSelectGame],
  );

  return (
    <>
      <div className={styles.grid}>
        {visibleGames.map((game) => (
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
            onClick={handleSelect(game)}
          />
        ))}
      </div>
      {hasMore && (
        <div ref={sentinelRef} aria-hidden="true" style={{ height: 1, width: '100%' }} />
      )}
    </>
  );
}
