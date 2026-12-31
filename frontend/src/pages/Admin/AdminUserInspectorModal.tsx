import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Globe, Library, Lock } from 'lucide-react';
import { Loader, Modal } from '@/components/Shared';
import { adminUserOverviewQuery } from '@/features/admin/queries';
import { formatBytes } from '@/features/boards/imageCompression';
import { useI18n } from '@/i18n/useI18n';
import type { User } from '@/types';
import styles from './Admin.module.css';

interface Props {
  user: User | null;
  onClose: () => void;
}

export default function AdminUserInspectorModal({ user, onClose }: Props) {
  const { tr } = useI18n();
  const overviewQuery = useQuery(adminUserOverviewQuery(user?.id ?? null));

  if (!user) return null;

  const overview = overviewQuery.data;

  return (
    <Modal open onClose={onClose} maxWidth="680px" showCloseButton>
      <div className={styles.inspectorContainer}>
        <div className={styles.inspectorHeader}>
          <div>
            <h3 className={styles.inspectorTitle}>
              {tr('Inspecionar:', 'Inspect:')} {user.username}
            </h3>
            <p className={styles.inspectorSubtitle}>{user.email}</p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <a
              href={`/profile/${encodeURIComponent(user.username)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.inspectorLinkBtn}
            >
              <ExternalLink aria-hidden="true" size={14} />
              {tr('Abrir Perfil', 'Open Profile')}
            </a>
            <a
              href={`/profile/${encodeURIComponent(user.username)}?tab=library`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.inspectorLinkBtn}
            >
              <Library aria-hidden="true" size={14} />
              {tr('Abrir Biblioteca', 'Open Library')}
            </a>
          </div>
        </div>

        {overviewQuery.isPending ? (
          <Loader message={tr('Carregando conteúdos do usuário...', 'Loading user content...')} />
        ) : overviewQuery.isError || !overview ? (
          <p className={styles.emptyText}>
            {tr('Não foi possível carregar os dados deste usuário.', 'Could not load user data.')}
          </p>
        ) : (
          <div className={`${styles.inspectorBody} scrollbar-visualmemory`}>
            <div className={styles.inspectorBadges}>
              <span className={styles.badge}>
                {overview.user.is_public ? <Globe size={12} /> : <Lock size={12} />}
                {' '}
                {tr('Perfil', 'Profile')}{' '}
                {overview.user.is_public ? tr('Público', 'Public') : tr('Privado', 'Private')}
              </span>
              <span className={styles.badge}>
                {tr('Biblioteca:', 'Library:')} {overview.counts.games}{' '}
                {overview.counts.games === 1 ? tr('jogo', 'game') : tr('jogos', 'games')}
              </span>
              <span className={styles.badge}>
                {tr('Sessões:', 'Sessions:')}{' '}
                {overview.user.sessions_public ? tr('Públicas', 'Public') : tr('Privadas', 'Private')}{' '}
                ({overview.counts.sessions})
              </span>
              <span className={styles.badge}>
                {tr('Conquistas:', 'Achievements:')}{' '}
                {overview.user.achievements_public
                  ? tr('Públicas', 'Public')
                  : tr('Privadas', 'Private')}{' '}
                ({overview.counts.achievements})
              </span>
            </div>

            <section className={styles.inspectorSection}>
              <h4 className={styles.inspectorSectionTitle}>
                Tier Lists ({overview.tierlists.length})
              </h4>
              {overview.tierlists.length === 0 ? (
                <p className={styles.inspectorEmpty}>
                  {tr('Nenhuma tier list criada.', 'No tier lists created.')}
                </p>
              ) : (
                <ul className={styles.inspectorList}>
                  {overview.tierlists.map((tl) => (
                    <li key={tl.id} className={styles.inspectorListItem}>
                      <span>
                        {tl.title}{' '}
                        <em className={styles.inspectorMeta}>
                          ({tl.is_public ? tr('Pública', 'Public') : tr('Privada', 'Private')})
                        </em>
                      </span>
                      <a
                        href={`/tierlists/${tl.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.inspectorSmallLink}
                      >
                        {tr('Abrir', 'Open')} <ExternalLink aria-hidden="true" size={12} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={styles.inspectorSection}>
              <h4 className={styles.inspectorSectionTitle}>
                {tr('Lousas Digitais', 'Digital Whiteboards')} ({overview.boards.length})
              </h4>
              {overview.boards.length === 0 ? (
                <p className={styles.inspectorEmpty}>
                  {tr('Nenhuma lousa digital criada.', 'No digital whiteboards created.')}
                </p>
              ) : (
                <ul className={styles.inspectorList}>
                  {overview.boards.map((board) => (
                    <li key={board.user_game_id} className={styles.inspectorListItem}>
                      <span>
                        {board.game_title}{' '}
                        <em className={styles.inspectorMeta}>
                          ({formatBytes(board.images_total_bytes)})
                        </em>
                      </span>
                      <a
                        href={`/board/${board.user_game_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.inspectorSmallLink}
                      >
                        {tr('Abrir Lousa', 'Open Board')}{' '}
                        <ExternalLink aria-hidden="true" size={12} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </Modal>
  );
}
