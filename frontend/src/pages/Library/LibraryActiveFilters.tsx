import { X } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import type { SortBy, YearField } from './Library.types';
import type { LibraryFiltersProps } from './LibraryFilters.types';
import styles from './Library.module.css';

interface Badge { id: string; label: string; onRemove: () => void }

export default function LibraryActiveFilters(props: LibraryFiltersProps) {
  const { tr, translateStatus } = useI18n();

  const yearLabels: Record<YearField, string> = {
    acquired_at: tr('Aquisição', 'Acquired'),
    started_at: tr('Início', 'Started'),
    finished_at: tr('Conclusão', 'Completed'),
    platinum_at: tr('Platina', 'Platinum'),
  };

  const sortLabels: Record<NonNullable<SortBy>, string> = {
    rating: tr('Nota', 'Rating'),
    started_at: tr('Data de início', 'Start date'),
    finished_at: tr('Data de término', 'Completion date'),
    platinum_at: tr('Data de platina', 'Platinum date'),
    acquired_at: tr('Data de aquisição', 'Acquired date'),
    title: tr('Título', 'Title'),
    hours_played: tr('Horas jogadas', 'Hours played'),
  };

  const badges: Badge[] = [];
  if (props.statusFilter !== 'Todos') badges.push({ id: 'status', label: `${tr('Status', 'Status')}: ${translateStatus(props.statusFilter)}`, onRemove: () => props.onStatusFilterChange('Todos') });
  if (props.storeFilter !== 'Todas') badges.push({ id: 'store', label: `${tr('Loja', 'Store')}: ${translateStatus(props.storeFilter)}`, onRemove: () => props.onStoreFilterChange('Todas') });
  if (props.originFilter !== 'all') badges.push({ id: 'origin', label: props.originFilter === 'manual' ? tr('Manual', 'Manual') : tr('Importado', 'Imported'), onRemove: () => props.onOriginFilterChange('all') });
  if (props.yearField && props.yearValue !== '') badges.push({
    id: 'year', label: `${tr('Ano', 'Year')} (${yearLabels[props.yearField]}): ${props.yearValue}`,
    onRemove: () => { props.onYearFieldChange(''); props.onYearValueChange(''); },
  });
  if (props.hoursOperator) {
    const label = props.hoursOperator === 'between'
      ? `${tr('Horas', 'Hours')}: ${props.hoursValue || 0} - ${props.hoursValueMax || '∞'}`
      : `${tr('Horas', 'Hours')} ${props.hoursOperator === 'gt' ? '>' : '<'} ${props.hoursValue || 0}`;
    badges.push({
      id: 'hours', label,
      onRemove: () => { props.onHoursOperatorChange(''); props.onHoursValueChange(''); props.onHoursValueMaxChange(''); },
    });
  }
  if (props.groupMode !== 'none') badges.push({ id: 'group', label: `${tr('Agrupar', 'Group')}: ${props.groupMode === 'status' ? tr('Status', 'Status') : tr('Loja', 'Store')}`, onRemove: () => props.onGroupModeChange('none') });
  if (props.sortBy) badges.push({ id: 'sort', label: `${tr('Ordenar', 'Sort')}: ${sortLabels[props.sortBy]} (${props.sortOrder === 'asc' ? tr('Crescente', 'Ascending') : tr('Decrescente', 'Descending')})`, onRemove: () => props.onSortByChange(null) });

  return (
    <div className={styles.activeRow}>
      <span className={styles.activeLabel}>{tr('ATIVOS:', 'ACTIVE:')}</span>
      <div className={styles.activeBadgesList}>
        {badges.map((badge) => (
          <span key={badge.id} className={styles.activeChip}>
            {badge.label}
            <button type="button" onClick={badge.onRemove} className={styles.chipRemoveBtn} aria-label={`${tr('Remover filtro', 'Remove filter')} ${badge.label}`}><X aria-hidden="true" /></button>
          </span>
        ))}
        {badges.length > 0 && <button type="button" onClick={props.onClearAllFilters} className={styles.clearAllBtn}>{tr('Limpar tudo', 'Clear all')}</button>}
      </div>
    </div>
  );
}
