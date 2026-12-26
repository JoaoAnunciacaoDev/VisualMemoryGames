import { ArrowDown, ArrowUp, Layers, List } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import type { SortBy } from './Library.types';
import type { LibraryFiltersProps } from './LibraryFilters.types';
import styles from './Library.module.css';

type Props = Pick<LibraryFiltersProps,
  'sortBy' | 'onSortByChange' | 'sortOrder' | 'onSortOrderChange' | 'groupMode' | 'onGroupModeChange'
>;

export default function LibrarySortAndGroup({
  sortBy, onSortByChange, sortOrder, onSortOrderChange, groupMode, onGroupModeChange,
}: Props) {
  const { tr } = useI18n();
  return (
    <div className={styles.sortAndGroupGrid}>
      <div className={styles.sortContainer}>
        <div className={styles.sectionHeader}><List aria-hidden="true" className={styles.sectionIcon} /><span>{tr('ORDENAÇÃO', 'SORTING')}</span></div>
        <div className={styles.sortControlsRow}>
          <select
            value={sortBy ?? ''}
            onChange={(e) => onSortByChange(e.target.value === '' ? null : e.target.value as Exclude<SortBy, null>)}
            className={`${styles.select} ${styles.sortSelect}`}
          >
            <option value="">{tr('Ordenar por...', 'Sort by...')}</option>
            <option value="rating">{tr('Nota', 'Rating')}</option><option value="started_at">{tr('Data de início', 'Start date')}</option>
            <option value="finished_at">{tr('Data de término', 'Completion date')}</option><option value="platinum_at">{tr('Data de platina', 'Platinum date')}</option>
            <option value="acquired_at">{tr('Data de aquisição', 'Acquired date')}</option><option value="title">{tr('Título', 'Title')}</option>
            <option value="hours_played">{tr('Horas jogadas', 'Hours played')}</option>
          </select>
          <button type="button" className={styles.sortOrderBtn} onClick={() => onSortOrderChange(sortOrder === 'asc' ? 'desc' : 'asc')} title={sortOrder === 'asc' ? tr('Crescente', 'Ascending') : tr('Decrescente', 'Descending')} aria-label={tr('Alternar ordem de classificação', 'Toggle sort order')}>
            {sortOrder === 'asc' ? <ArrowUp aria-hidden="true" /> : <ArrowDown aria-hidden="true" />}
          </button>
        </div>
      </div>
      <div className={styles.groupContainer}>
        <div className={styles.sectionHeader}><Layers aria-hidden="true" className={styles.sectionIcon} /><span>{tr('AGRUPAR POR', 'GROUP BY')}</span></div>
        <div className={styles.groupControlsRow}>
          {(['status', 'store'] as const).map((mode) => (
            <button key={mode} type="button" className={`${styles.groupOptionBtn} ${groupMode === mode ? styles.groupOptionBtnActive : ''}`} onClick={() => onGroupModeChange(groupMode === mode ? 'none' : mode)}>
              {mode === 'status' ? tr('Status', 'Status') : tr('Loja', 'Store')}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
