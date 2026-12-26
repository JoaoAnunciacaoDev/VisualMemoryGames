import { Search, SlidersHorizontal } from 'lucide-react';
import { Input } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import LibraryActiveFilters from './LibraryActiveFilters';
import LibraryFilterFields from './LibraryFilterFields';
import LibrarySortAndGroup from './LibrarySortAndGroup';
import type { LibraryFiltersProps } from './LibraryFilters.types';
import styles from './Library.module.css';

export default function LibraryFilters(props: LibraryFiltersProps) {
  const { tr } = useI18n();
  return (
    <div className={styles.filterSectionContainer}>
      <div className={styles.searchRow}>
        <div className={styles.searchInputWrapper}>
          <Search aria-hidden="true" className={styles.searchIcon} />
          <Input
            className={styles.searchInput}
            type="text"
            placeholder={tr('Pesquisar na biblioteca...', 'Search your library...')}
            value={props.search}
            onChange={(event) => props.onSearchChange(event.target.value)}
            aria-label={tr('Pesquisar na biblioteca', 'Search your library')}
          />
        </div>
      </div>
      <div className={styles.sectionHeader}>
        <SlidersHorizontal aria-hidden="true" className={styles.sectionIcon} />
        <span>{tr('FILTROS', 'FILTERS')}</span>
      </div>
      <LibraryFilterFields {...props} />
      <div className={styles.sectionDivider} />
      <LibrarySortAndGroup {...props} />
      <LibraryActiveFilters {...props} />
    </div>
  );
}
