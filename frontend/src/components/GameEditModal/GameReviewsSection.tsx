import { useState } from 'react';
import { Star } from 'lucide-react';
import Button from '@/components/Shared/Button/Button';
import ConfirmModal from '@/components/Shared/ConfirmModal/ConfirmModal';
import { useI18n } from '@/i18n/useI18n';
import styles from './GameEditModal.module.css';
import ReviewMarkdown from './ReviewMarkdown';
import type { GameReviewsController } from './useGameReviews';

interface Props {
  controller: GameReviewsController;
  rating: number | null | undefined;
  disabled: boolean;
}

export default function GameReviewsSection({ controller, rating, disabled }: Props) {
  const { locale, tr } = useI18n();
  const [reviewIdToDelete, setReviewIdToDelete] = useState<string | null>(null);

  const formatReviewDate = (date: string) => new Date(date).toLocaleString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const confirmDelete = async () => {
    if (!reviewIdToDelete) return;
    await controller.remove(reviewIdToDelete);
    setReviewIdToDelete(null);
  };

  return (
    <div className={styles.reviewsWrapper}>
      <div id="review-form-anchor" className={styles.reviewFormBox}>
        <h4 className={styles.reviewFormTitle}>{controller.editingReviewId ? tr('Editar Avaliação', 'Edit Review') : tr('Escrever Nova Avaliação', 'Write New Review')}</h4>
        <div className={styles.reviewFormRatingReadOnly}>
          {tr('Nota vinculada:', 'Linked rating:')}{' '}
          <strong className={styles.ratingHighlight}>
            {rating !== null && rating !== undefined ? <><Star aria-hidden="true" size={14} /> {rating.toFixed(1)}/10</> : tr('Sem nota', 'No rating')}
          </strong>
        </div>
        <textarea
          className={`${styles.reviewTextarea} scrollbar-visualmemory`}
          value={controller.notes}
          onChange={(event) => controller.setNotes(event.target.value)}
          placeholder={tr('Escreva sua avaliação em Markdown (suporta negrito, listas, títulos)...', 'Write your review in Markdown (supports bold, lists, headings)...')}
          rows={4}
          disabled={disabled}
        />
        <div className={styles.reviewFormActionButtons}>
          <Button variant="primary" onClick={() => void controller.save()} disabled={disabled || (rating === null && !controller.notes.trim())}>
            {controller.editingReviewId ? tr('Salvar Alterações', 'Save Changes') : tr('Adicionar Avaliação', 'Add Review')}
          </Button>
          {controller.editingReviewId && <Button variant="ghost" onClick={controller.cancelEditing} disabled={disabled}>{tr('Cancelar', 'Cancel')}</Button>}
        </div>
      </div>

      <div className={styles.reviewsHistoryHeader}>
        <span className={styles.reviewsHistoryTitle}>{tr('Histórico de Notas e Comentários', 'Ratings & Reviews History')} ({controller.reviews.length})</span>
        <button type="button" className={styles.toggleHistoryBtn} onClick={() => controller.setShowHistory(!controller.showHistory)}>
          {controller.showHistory ? tr('Ocultar histórico', 'Hide history') : tr('Mostrar histórico', 'Show history')}
        </button>
      </div>

      {controller.showHistory && (
        <div className={styles.timelineList}>
          {controller.isLoading ? <div className={styles.reviewsLoadingMessage}>{tr('Carregando avaliações...', 'Loading reviews...')}</div>
            : controller.reviews.length === 0 ? <div className={styles.noReviewsMessage}>{tr('Nenhuma avaliação registrada ainda.', 'No reviews logged yet.')}</div>
              : (
                <div className={styles.timelineContainer}>
                  {controller.reviews.map((review) => {
                    const createdAt = formatReviewDate(review.created_at);
                    const updatedAt = formatReviewDate(review.updated_at);
                    const isEdited = new Date(review.updated_at).getTime() - new Date(review.created_at).getTime() > 5000;
                    return (
                      <div key={review.id} className={styles.timelineItem}>
                        <div className={styles.timelinePoint} />
                        <div className={styles.timelineCard}>
                          <div className={styles.timelineCardHeader}>
                            <div className={styles.timelineRatingBadge}>{review.rating !== null ? <><Star aria-hidden="true" size={14} /> {review.rating.toFixed(1)}/10</> : tr('Sem nota', 'No rating')}</div>
                            <div className={styles.timelineDate}>
                              {tr('Avaliado em', 'Reviewed on')} {createdAt}
                              {isEdited && <span className={styles.editedTag} title={`${tr('Editado em', 'Edited on')} ${updatedAt}`}>&nbsp;• ({tr('Editado em', 'Edited on')} {updatedAt})</span>}
                            </div>
                            <div className={styles.timelineActions}>
                              <button type="button" className={styles.timelineActionBtn} onClick={() => controller.startEditing(review)} disabled={disabled}>{tr('Editar', 'Edit')}</button>
                              <button type="button" className={`${styles.timelineActionBtn} ${styles.timelineActionBtnDelete}`} onClick={() => setReviewIdToDelete(review.id)} disabled={disabled}>{tr('Excluir', 'Delete')}</button>
                            </div>
                          </div>
                          {review.notes && <ReviewMarkdown markdown={review.notes} className={styles.timelineContent} />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
        </div>
      )}

      <ConfirmModal
        isOpen={reviewIdToDelete !== null}
        title={tr('Excluir Avaliação', 'Delete Review')}
        message={tr('Tem certeza que deseja excluir esta avaliação do histórico? Esta ação não pode ser desfeita.', 'Are you sure you want to delete this review from history? This action cannot be undone.')}
        confirmText={tr('Sim, excluir', 'Yes, delete')}
        cancelText={tr('Cancelar', 'Cancel')}
        isDestructive
        onConfirm={() => void confirmDelete()}
        onCancel={() => setReviewIdToDelete(null)}
      />
    </div>
  );
}
