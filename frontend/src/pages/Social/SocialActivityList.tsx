import { Link } from '@tanstack/react-router';
import type { Activity } from '@/features/social/queries';
import { useI18n } from '@/i18n/useI18n';
import { formatDateTime } from '@/utils/date';
import styles from './Social.module.css';

function ActivityHeader({ activity }: { activity: Activity }) {
  const { tr, translateStatus } = useI18n();
  const userLink = <span className={styles.username}><Link to="/profile/$userId" params={{ userId: activity.username }}>{activity.username}</Link></span>;
  if (activity.action_type === 'FOLLOW' && activity.target_user) return <>{userLink} {tr('começou a seguir', 'started following')} <span className={styles.targetUsername}><Link to="/profile/$userId" params={{ userId: activity.target_user.username }}>{activity.target_user.username}</Link></span></>;
  if ((activity.action_type === 'CREATED_TIERLIST' || activity.action_type === 'UPDATED_TIERLIST') && activity.tierlist_id) {
    return <>{userLink} {activity.action_type === 'CREATED_TIERLIST' ? tr('criou', 'created') : tr('atualizou', 'updated')} {tr('a Tier List', 'the Tier List')} <span className={styles.tierlistLink}><Link to="/tierlists/$id" params={{ id: activity.tierlist_id }}>{activity.tierlist_title}</Link></span></>;
  }
  const statusLabel = activity.context ? translateStatus(activity.context.replace('_', ' ')) : '';
  const text = activity.action_type === 'ADDED'
    ? tr('adicionou à biblioteca', 'added to library')
    : activity.action_type === 'UPDATED_STATUS'
      ? `${tr('mudou o status para', 'changed status to')} ${statusLabel}`
      : activity.action_type === 'RATED'
        ? `${tr('avaliou com', 'rated')} ${activity.context} ${tr('estrelas', 'stars')}`
        : activity.action_type === 'PLATINUM'
          ? tr('platinou', 'platinized')
          : tr('interagiu com', 'interacted with');
  return <>{userLink} <span className={styles.actionText}>{text}</span> <span className={styles.gameTitle}>{activity.game?.title}</span></>;
}

export default function SocialActivityList({ activities, emptyMessage }: { activities: Activity[]; emptyMessage: string }) {
  if (activities.length === 0) return <p className={styles.empty}>{emptyMessage}</p>;
  return (
    <div className={styles.activityList}>
      {activities.map((activity) => (
        <article key={activity.id} className={styles.activityCard}>
          <div className={styles.actHeader}><ActivityHeader activity={activity} /></div>
          {activity.game?.cover_url && <img src={activity.game.cover_url} alt={activity.game.title} className={styles.actCover} />}
          {activity.action_type === 'RATED' && activity.commentary && (
            <blockquote className={styles.commentaryBox}><span className={styles.commentaryQuote}>“</span><p className={styles.commentaryText}>{activity.commentary}</p><span className={styles.commentaryQuote}>”</span></blockquote>
          )}
          <div className={styles.actDate}>{formatDateTime(activity.created_at)}</div>
        </article>
      ))}
    </div>
  );
}
