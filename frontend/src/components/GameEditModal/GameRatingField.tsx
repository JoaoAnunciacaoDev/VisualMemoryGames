import RatingStars from '@/components/RatingStars/RatingStars';
import { useI18n } from '@/i18n/useI18n';
import styles from './GameEditModal.module.css';

interface Props {
  rating: number | null | undefined;
  canReview: boolean;
  disabled: boolean;
  onChange: (rating: number | null) => void;
}

export default function GameRatingField({ rating, canReview, disabled, onChange }: Props) {
  const { tr } = useI18n();
  return (
    <div className={styles.ratingCardBox}>
      <span className={styles.ratingBoxSubtitle}>{tr('Sua nota', 'Your rating')}</span>
      {canReview ? (
        <div className={styles.ratingStarsArea}>
          <RatingStars value={rating ?? null} onChange={onChange} disabled={disabled} />
          <div className={styles.ratingValueLabel}>{rating !== null && rating !== undefined ? `${rating.toFixed(1)} / 10` : tr('Sem nota', 'No rating')}</div>
          {rating !== null && rating !== undefined && (
            <button type="button" className={styles.clearRatingBtn} onClick={() => onChange(null)} disabled={disabled}>{tr('Remover nota', 'Remove rating')}</button>
          )}
        </div>
      ) : <div className={styles.disabledRatingArea}>{tr('Mude o status para avaliar', 'Change status to rate')}</div>}
    </div>
  );
}
