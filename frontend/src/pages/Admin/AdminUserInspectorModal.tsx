import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Lock, Globe } from 'lucide-react';
import { Loader, Modal } from '@/components/Shared';
import { adminUserOverviewQuery } from '@/features/admin/queries';
import { formatBytes } from '@/features/boards/imageCompression';
import type { User } from '@/types';
import styles from './Admin.module.css';

interface Props {
  user: User | null;
  onClose: () => void;
}

export default function AdminUserInspectorModal({ user, onClose }: Props) {
  const overviewQuery = useQuery(adminUserOverviewQuery(user?.id ?? null));

  if (!user) return null;

  const overview = overviewQuery.data;

  return (
    <Modal open onClose={onClose} maxWidth="680px" showCloseButton>
      <div className={styles.inspectorContainer}>
        <div className={styles.inspectorHeader}>
          <div>
            <h3 className={styles.inspectorTitle}>Inspecionar: {user.username}</h3>
            <p className={styles.inspectorSubtitle}>{user.email}</p>
          </div>
          <a
            href={`/profile/${user.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.inspectorLinkBtn}
          >
            <ExternalLink aria-hidden="true" size={14} />
            Abrir Perfil
          </a>
        </div>

        {overviewQuery.isPending ? (
          <Loader message="Carregando conteúdos do usuário..." />
        ) : overviewQuery.isError || !overview ? (
          <p className={styles.emptyText}>Não foi possível carregar os dados deste usuário.</p>
        ) : (
          <div className={`${styles.inspectorBody} scrollbar-visualmemory`}>
            <div className={styles.inspectorBadges}>
              <span className={styles.badge}>
                {overview.user.is_public ? <Globe size={12} /> : <Lock size={12} />}
                {' '}Perfil {overview.user.is_public ? 'Público' : 'Privado'}
              </span>
              <span className={styles.badge}>
                Sessões: {overview.user.sessions_public ? 'Públicas' : 'Privadas'} ({overview.counts.sessions})
              </span>
              <span className={styles.badge}>
                Conquistas: {overview.user.achievements_public ? 'Públicas' : 'Privadas'} ({overview.counts.achievements})
              </span>
            </div>

            <section className={styles.inspectorSection}>
              <h4 className={styles.inspectorSectionTitle}>
                Tier Lists ({overview.tierlists.length})
              </h4>
              {overview.tierlists.length === 0 ? (
                <p className={styles.inspectorEmpty}>Nenhuma tier list criada.</p>
              ) : (
                <ul className={styles.inspectorList}>
                  {overview.tierlists.map((tl) => (
                    <li key={tl.id} className={styles.inspectorListItem}>
                      <span>
                        {tl.title}{' '}
                        <em className={styles.inspectorMeta}>
                          ({tl.is_public ? 'Pública' : 'Privada'})
                        </em>
                      </span>
                      <a
                        href={`/tierlists/${tl.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.inspectorSmallLink}
                      >
                        Abrir <ExternalLink aria-hidden="true" size={12} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={styles.inspectorSection}>
              <h4 className={styles.inspectorSectionTitle}>
                Lousas Digitais ({overview.boards.length})
              </h4>
              {overview.boards.length === 0 ? (
                <p className={styles.inspectorEmpty}>Nenhuma lousa digital criada.</p>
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
                        Abrir Lousa <ExternalLink aria-hidden="true" size={12} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={styles.inspectorSection}>
              <h4 className={styles.inspectorSectionTitle}>
                Biblioteca ({overview.games.length} jogos carregados)
              </h4>
              {overview.games.length === 0 ? (
                <p className={styles.inspectorEmpty}>Nenhum jogo na biblioteca.</p>
              ) : (
                <ul className={styles.inspectorList}>
                  {overview.games.slice(0, 30).map((game) => (
                    <li key={game.id} className={styles.inspectorListItem}>
                      <span>{game.title}</span>
                      <span className={styles.inspectorMeta}>
                        {game.status}
                        {game.hours_played ? ` • ${game.hours_played}h` : ''}
                        {game.rating !== null ? ` • ★ ${game.rating}` : ''}
                      </span>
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
