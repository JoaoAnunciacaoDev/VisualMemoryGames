import { Input } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import type { HoursOperator, OriginFilter, YearField } from './Library.types';
import type { LibraryFiltersProps } from './LibraryFilters.types';
import styles from './Library.module.css';

type Props = Pick<LibraryFiltersProps,
  | 'statusFilter' | 'onStatusFilterChange' | 'storeFilter' | 'onStoreFilterChange'
  | 'originFilter' | 'onOriginFilterChange' | 'yearField' | 'onYearFieldChange'
  | 'yearValue' | 'onYearValueChange' | 'hoursOperator' | 'onHoursOperatorChange'
  | 'hoursValue' | 'onHoursValueChange' | 'hoursValueMax' | 'onHoursValueMaxChange'
  | 'statusOptions' | 'storeOptions'
>;

export default function LibraryFilterFields(props: Props) {
  const { tr, translateStatus } = useI18n();
  const {
    statusFilter, onStatusFilterChange, storeFilter, onStoreFilterChange,
    originFilter, onOriginFilterChange, yearField, onYearFieldChange,
    yearValue, onYearValueChange, hoursOperator, onHoursOperatorChange,
    hoursValue, onHoursValueChange, hoursValueMax, onHoursValueMaxChange,
    statusOptions, storeOptions,
  } = props;

  const originOptions: { value: OriginFilter; label: string }[] = [
    { value: 'all', label: tr('Todos', 'All') },
    { value: 'imported', label: tr('Importado', 'Imported') },
    { value: 'manual', label: tr('Manual', 'Manual') },
  ];

  const numberValue = (value: string) => value === '' ? '' : Number(value);

  return (
    <div className={styles.filtersGrid}>
      <div className={styles.filterField}>
        <label className={styles.fieldLabel}>{tr('STATUS', 'STATUS')}</label>
        <select value={statusFilter} onChange={(e) => onStatusFilterChange(e.target.value)} className={styles.select}>
          {statusOptions.map((status) => <option key={status} value={status}>{translateStatus(status)}</option>)}
        </select>
      </div>
      <div className={styles.filterField}>
        <label className={styles.fieldLabel}>{tr('LOJA', 'STORE')}</label>
        <select value={storeFilter} onChange={(e) => onStoreFilterChange(e.target.value)} className={styles.select}>
          {storeOptions.map((store) => <option key={store} value={store}>{translateStatus(store)}</option>)}
        </select>
      </div>
      <div className={styles.filterField}>
        <span className={styles.fieldLabel}>{tr('ORIGEM', 'ORIGIN')}</span>
        <div className={styles.segmentedControl}>
          {originOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`${styles.segmentBtn} ${originFilter === option.value ? styles.segmentBtnActive : ''}`}
              onClick={() => onOriginFilterChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.filterPairRow}>
        <div className={styles.filterFieldFlex}>
          <label className={styles.fieldLabel}>{tr('TIPO DE ANO', 'YEAR TYPE')}</label>
          <select value={yearField} onChange={(e) => onYearFieldChange(e.target.value as YearField | '')} className={styles.select}>
            <option value="">{tr('Ano de...', 'Year of...')}</option>
            <option value="acquired_at">{tr('Aquisição', 'Acquired')}</option>
            <option value="started_at">{tr('Início', 'Started')}</option>
            <option value="finished_at">{tr('Conclusão', 'Completed')}</option>
            <option value="platinum_at">{tr('Platina', 'Platinum')}</option>
          </select>
        </div>
        <div className={styles.filterFieldNarrow}>
          <label className={styles.fieldLabel}>{tr('ANO', 'YEAR')}</label>
          <Input type="number" placeholder="2024" value={yearValue} onChange={(e) => onYearValueChange(numberValue(e.target.value))} disabled={!yearField} min={1970} max={new Date().getFullYear()} className={styles.numberInput} />
        </div>
      </div>
      <div className={styles.filterPairRow}>
        <div className={styles.filterFieldFlex}>
          <label className={styles.fieldLabel}>{tr('FILTRO DE HORAS', 'HOURS FILTER')}</label>
          <select value={hoursOperator} onChange={(e) => onHoursOperatorChange(e.target.value as HoursOperator)} className={styles.select}>
            <option value="">{tr('Horas jogadas', 'Hours played')}</option>
            <option value="lt">{tr('Menor que', 'Less than')}</option>
            <option value="gt">{tr('Maior que', 'Greater than')}</option>
            <option value="between">{tr('Entre', 'Between')}</option>
          </select>
        </div>
        <div className={styles.filterFieldNarrow}>
          <label className={styles.fieldLabel}>{tr('HORAS', 'HOURS')}</label>
          {hoursOperator === 'between' ? (
            <div className={styles.rangeInputs}>
              <Input type="number" placeholder={tr('Min', 'Min')} value={hoursValue} onChange={(e) => onHoursValueChange(numberValue(e.target.value))} min={0} step={0.1} />
              <Input type="number" placeholder={tr('Máx', 'Max')} value={hoursValueMax} onChange={(e) => onHoursValueMaxChange(numberValue(e.target.value))} min={0} step={0.1} />
            </div>
          ) : (
            <Input type="number" placeholder="0" value={hoursValue} onChange={(e) => onHoursValueChange(numberValue(e.target.value))} disabled={!hoursOperator} min={0} step={0.1} className={styles.numberInput} />
          )}
        </div>
      </div>
    </div>
  );
}
