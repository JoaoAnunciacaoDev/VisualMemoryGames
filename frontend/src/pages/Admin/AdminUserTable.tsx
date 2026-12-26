import { useI18n } from '@/i18n/useI18n';
import type { User } from '@/types';
import { formatDate, formatDateTime } from '@/utils/date';
import styles from './Admin.module.css';

export default function AdminUserTable({
  users,
  onInspect,
  onToggleAdmin,
  onToggleActive,
  onDelete,
}: {
  users: User[];
  onInspect?: (user: User) => void;
  onToggleAdmin: (user: User) => void;
  onToggleActive: (user: User) => void;
  onDelete: (user: User) => void;
}) {
  const { tr } = useI18n();
  if (users.length === 0) return <p className={styles.emptyText}>{tr('Nenhum usuário correspondente encontrado.', 'No matching users found.')}</p>;
  return (
    <div className={styles.tableWrapper}>
      <table className={styles.table}>
        <thead><tr>{[tr('Usuário', 'User'), tr('Cargo', 'Role'), tr('Status', 'Status'), tr('Jogos', 'Games'), tr('Último Acesso', 'Last Active'), tr('Data de Cadastro', 'Joined'), tr('Ações', 'Actions')].map((heading) => <th key={heading} className={styles.th}>{heading}</th>)}</tr></thead>
        <tbody>{users.map((user) => (
          <tr key={user.id} className={styles.tr}>
            <td className={styles.td}><div className={styles.usernameCell}><span className={styles.username}>{user.username}</span><span className={styles.email}>{user.email}</span></div></td>
            <td className={styles.td}><span className={`${styles.badge} ${user.is_admin ? styles.adminBadge : styles.userBadge}`}>{user.is_admin ? 'Admin' : tr('Usuário', 'User')}</span></td>
            <td className={styles.td}><span className={`${styles.badge} ${!user.is_deleted ? styles.activeBadge : styles.inactiveBadge}`}>{!user.is_deleted ? tr('Ativo', 'Active') : tr('Desativado', 'Deactivated')}</span></td>
            <td className={styles.td}><span className={styles.gamesCount}>{user.games_count ?? 0}</span></td>
            <td className={styles.td}>{user.last_active_at ? formatDateTime(user.last_active_at) : tr('Nunca', 'Never')}</td>
            <td className={styles.td}>{formatDate(user.created_at)}</td>
            <td className={styles.td}><div className={styles.actions}>
              {onInspect && (
                <button type="button" className={styles.actionButton} onClick={() => onInspect(user)}>{tr('Inspecionar', 'Inspect')}</button>
              )}
              <button type="button" className={`${styles.actionButton} ${user.is_admin ? styles.actionButtonActive : ''}`} onClick={() => onToggleAdmin(user)}>{user.is_admin ? tr('Revogar Admin', 'Revoke Admin') : tr('Tornar Admin', 'Make Admin')}</button>
              <button type="button" className={`${styles.actionButton} ${user.is_deleted ? styles.actionButtonActive : styles.actionButtonInactive}`} onClick={() => onToggleActive(user)}>{user.is_deleted ? tr('Ativar Conta', 'Activate Account') : tr('Desativar', 'Deactivate')}</button>
              <button type="button" className={`${styles.actionButton} ${styles.deleteButton}`} onClick={() => onDelete(user)}>{tr('Excluir', 'Delete')}</button>
            </div></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
