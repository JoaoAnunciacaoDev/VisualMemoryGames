import type { SystemStats } from '@/features/admin/queries';
import { useI18n } from '@/i18n/useI18n';
import styles from './Admin.module.css';

export default function AdminStats({ stats }: { stats: SystemStats }) {
  const { tr } = useI18n();
  const items = [
    [tr('Total de Usuários', 'Total Users'), stats.total_users],
    [tr('Usuários Ativos', 'Active Users'), stats.active_users],
    [tr('Usuários Desativados', 'Deactivated Users'), stats.inactive_users],
    [tr('Administradores', 'Administrators'), stats.admin_users],
  ] as const;
  return <div className={styles.statsGrid}>{items.map(([label, value]) => <div className={styles.statCard} key={label}><span className={styles.statTitle}>{label}</span><span className={styles.statValue}>{value}</span></div>)}</div>;
}
