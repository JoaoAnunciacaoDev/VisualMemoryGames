import type { FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import type { UserProfile } from '@/features/social/queries';
import { useI18n } from '@/i18n/useI18n';
import styles from './Social.module.css';

export default function SocialUserSearch({ query, users, loading, onSearch, onFollow }: {
  query: string;
  users: UserProfile[];
  loading: boolean;
  onSearch: (query: string) => void;
  onFollow: (userId: string, following: boolean) => void;
}) {
  const { tr } = useI18n();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get('q') ?? '').trim();
    if (value) onSearch(value);
  };
  return (
    <div className={styles.searchSection}>
      <form onSubmit={submit} className={styles.searchForm}>
        <input type="text" name="q" placeholder={tr('Pesquisar por nome de usuário...', 'Search by username...')} key={query} defaultValue={query} className={styles.searchInput} />
        <button type="submit" className={styles.searchBtn} disabled={loading}>{tr('Buscar', 'Search')}</button>
      </form>
      <div className={styles.userList}>
        {loading && <p>{tr('Pesquisando...', 'Searching...')}</p>}
        {!loading && users.length === 0 && query && <p className={styles.empty}>{tr('Nenhum usuário encontrado.', 'No users found.')}</p>}
        {users.map((user) => (
          <article key={user.id} className={styles.userCard}>
            <div className={styles.userInfo}>
              <Link to="/profile/$userId" params={{ userId: user.username }} className={styles.usernameLink}>{user.username}</Link>
              <span className={styles.stats}>{user.followers_count} {tr('seguidores', 'followers')} • {user.following_count} {tr('seguindo', 'following')}</span>
            </div>
            <button className={`${styles.followBtn} ${user.is_following ? styles.following : ''}`} onClick={() => onFollow(user.id, !!user.is_following)}>{user.is_following ? tr('Deixar de Seguir', 'Unfollow') : tr('Seguir', 'Follow')}</button>
          </article>
        ))}
      </div>
    </div>
  );
}
