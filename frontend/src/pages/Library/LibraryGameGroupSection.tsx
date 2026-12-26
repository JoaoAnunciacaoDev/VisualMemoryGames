import { ChevronDown, ChevronRight } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import type { LibraryGame } from '@/types';
import LibraryGameGrid from './LibraryGameGrid';
import styles from './Library.module.css';

interface Props {
  label: string;
  games: LibraryGame[];
  collapsed: boolean;
  onToggle: () => void;
  onSelectGame: (game: LibraryGame) => void;
}

export default function LibraryGameGroupSection({
  label,
  games,
  collapsed,
  onToggle,
  onSelectGame,
}: Props) {
  const { tr, translateStatus } = useI18n();
  return (
    <section className={styles.statusGroup}>
      <button
        type="button"
        className={`${styles.statusGroupTitle} ${!collapsed ? styles.statusGroupTitleExpanded : ''}`}
        onClick={onToggle}
        title={tr('Clique para expandir/recolher', 'Click to expand/collapse')}
        aria-expanded={!collapsed}
      >
        {collapsed ? (
          <ChevronRight aria-hidden="true" size={16} />
        ) : (
          <ChevronDown aria-hidden="true" size={16} />
        )}
        {translateStatus(label)} ({games.length})
      </button>
      {!collapsed && <LibraryGameGrid games={games} onSelectGame={onSelectGame} />}
    </section>
  );
}
