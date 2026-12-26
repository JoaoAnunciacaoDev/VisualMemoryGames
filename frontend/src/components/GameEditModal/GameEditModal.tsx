import { useEffect, useState } from 'react';
import { BookOpen, SlidersHorizontal, Star, Trophy } from 'lucide-react';
import Button from '@/components/Shared/Button/Button';
import ConfirmModal from '@/components/Shared/ConfirmModal/ConfirmModal';
import Modal from '@/components/Shared/Modal/Modal';
import { useConfirmAction } from '@/hooks/useConfirmAction';
import { type EditGamePayload, useGameEditForm } from '@/hooks/useGameEditForm';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import type { LibraryGame } from '@/types';
import { getApiErrorMessage } from '@/utils/apiError';
import styles from './GameEditModal.module.css';
import CoverEditor from './CoverEditor';
import GameAchievementsSection from './GameAchievementsSection';
import GameDateFields from './GameDateFields';
import GameEditHeader from './GameEditHeader';
import GameMetadataFields from './GameMetadataFields';
import GameProgressFields from './GameProgressFields';
import GameRatingField from './GameRatingField';
import GameReviewsSection from './GameReviewsSection';
import GameSessionsSection from './GameSessionsSection';
import { useGameAchievements } from './useGameAchievements';
import { useGameReviews } from './useGameReviews';
import { useGameSessions } from './useGameSessions';

type EditModalTab = 'details' | 'sessions' | 'achievements' | 'reviews';

interface Props {
  game: LibraryGame;
  onSave: (data: EditGamePayload) => Promise<void>;
  onRemove: () => Promise<void>;
  onClose: () => void;
}

export default function GameEditModal({ game, onSave, onRemove, onClose }: Props) {
  const { showToast } = useToast();
  const { t } = useI18n();
  const {
    form,
    coverFile,
    fileError,
    editTitle,
    setEditTitle,
    editReleaseYear,
    setEditReleaseYear,
    editPlatforms,
    setEditPlatforms,
    editGenres,
    setEditGenres,
    canReview,
    updateField,
    handleStatusChange,
    handleFileChange,
    handleUrlChange,
    clearCoverFile,
    handleSave,
    displayCover,
  } = useGameEditForm(game);
  const [activeTab, setActiveTab] = useState<EditModalTab>('details');
  const [activeEditField, setActiveEditField] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const confirmRemoveModal = useConfirmAction();

  const toggleEditField = (field: string) => {
    setActiveEditField((currentField) => currentField === field ? null : field);
  };

  const currentTab: EditModalTab = canReview ? activeTab : 'details';

  const reviewsController = useGameReviews({
    userGameId: game.id,
    rating: form.rating,
    enabled: canReview,
    onAllDeleted: () => {
      updateField('rating', null);
      updateField('notes', null);
    },
  });

  const sessionsController = useGameSessions({
    userGameId: game.id,
    enabled: canReview,
  });

  const achievementsController = useGameAchievements({
    userGameId: game.id,
    enabled: canReview && currentTab === 'achievements',
  });

  useEffect(() => {
    const latest = reviewsController.latestReview;
    if (latest) {
      updateField('rating', latest.rating);
      updateField('notes', latest.notes);
    }
  }, [reviewsController.latestReview, updateField]);

  const handleSubmit = async () => {
    setIsSaving(true);
    try {
      await onSave(await handleSave());
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Erro ao salvar alterações.'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmRemove = async () => {
    setIsRemoving(true);
    try {
      await onRemove();
    } catch {
      showToast('Erro ao remover jogo.', 'error');
    } finally {
      setIsRemoving(false);
      confirmRemoveModal.close();
    }
  };

  const isBusy =
    isSaving
    || isRemoving
    || reviewsController.isMutating
    || sessionsController.isMutating
    || achievementsController.isMutating;

  return (
    <Modal open onClose={() => !isBusy && onClose()} maxWidth="720px" showCloseButton={false}>
      <div className={styles.modalContent}>
        <GameEditHeader
          game={game}
          displayCover={displayCover}
          editTitle={editTitle}
          setEditTitle={setEditTitle}
          editReleaseYear={editReleaseYear}
          setEditReleaseYear={setEditReleaseYear}
          status={form.status}
          favorite={form.favorite}
          activeEditField={activeEditField}
          disabled={isBusy}
          closeDisabled={isSaving || isRemoving}
          onToggleEditField={toggleEditField}
          onFavoriteChange={(favorite) => updateField('favorite', favorite)}
          onClose={onClose}
        />

        {canReview && (
          <div className={styles.modalTabsBar} role="tablist" aria-label="Seções do jogo">
            <button
              type="button"
              role="tab"
              aria-selected={currentTab === 'details'}
              className={`${styles.modalTabBtn} ${currentTab === 'details' ? styles.modalTabBtnActive : ''}`}
              onClick={() => setActiveTab('details')}
            >
              <SlidersHorizontal aria-hidden="true" size={15} />
              <span>{t('modal.tab.details')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={currentTab === 'sessions'}
              className={`${styles.modalTabBtn} ${currentTab === 'sessions' ? styles.modalTabBtnActive : ''}`}
              onClick={() => setActiveTab('sessions')}
            >
              <BookOpen aria-hidden="true" size={15} />
              <span>{t('modal.tab.sessions')}</span>
              {sessionsController.sessions.length > 0 && (
                <span className={styles.modalTabCount}>{sessionsController.sessions.length}</span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={currentTab === 'achievements'}
              className={`${styles.modalTabBtn} ${currentTab === 'achievements' ? styles.modalTabBtnActive : ''}`}
              onClick={() => setActiveTab('achievements')}
            >
              <Trophy aria-hidden="true" size={15} />
              <span>{t('modal.tab.achievements')}</span>
              {achievementsController.summary.total > 0 && (
                <span className={styles.modalTabCount}>
                  {achievementsController.summary.unlocked}/{achievementsController.summary.total}
                </span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={currentTab === 'reviews'}
              className={`${styles.modalTabBtn} ${currentTab === 'reviews' ? styles.modalTabBtnActive : ''}`}
              onClick={() => setActiveTab('reviews')}
            >
              <Star aria-hidden="true" size={15} />
              <span>{t('modal.tab.reviews')}</span>
              {reviewsController.reviews.length > 0 && (
                <span className={styles.modalTabCount}>{reviewsController.reviews.length}</span>
              )}
            </button>
          </div>
        )}

        <div className={`${styles.fields} scrollbar-visualmemory`}>
          {activeEditField === 'cover' && (
            <CoverEditor
              coverUrl={form.custom_cover_url ?? ''}
              coverFile={coverFile}
              fileError={fileError}
              disabled={isBusy}
              onUrlChange={handleUrlChange}
              onFileChange={handleFileChange}
              onClearFile={clearCoverFile}
              onClose={() => setActiveEditField(null)}
            />
          )}

          {currentTab === 'details' && (
            <>
              <GameProgressFields form={form} canReview={canReview} activeEditField={activeEditField} disabled={isBusy} onToggleEditField={toggleEditField} onStatusChange={handleStatusChange} onFieldChange={updateField} />
              <GameDateFields form={form} canReview={canReview} activeEditField={activeEditField} disabled={isBusy} onToggleEditField={toggleEditField} onFieldChange={updateField} />
              <GameRatingField rating={form.rating} canReview={canReview} disabled={isBusy} onChange={(rating) => updateField('rating', rating)} />
              <GameMetadataFields
                platforms={editPlatforms}
                genres={editGenres}
                editable={game.is_manual}
                activeEditField={activeEditField}
                disabled={isBusy}
                onToggleEditField={toggleEditField}
                onPlatformsChange={setEditPlatforms}
                onGenresChange={setEditGenres}
              />
            </>
          )}

          {canReview && currentTab === 'sessions' && (
            <GameSessionsSection controller={sessionsController} disabled={isBusy} />
          )}

          {canReview && currentTab === 'achievements' && (
            <GameAchievementsSection
              controller={achievementsController}
              currentStatus={form.status}
              disabled={isBusy}
              onMarkPlatinized={() => {
                handleStatusChange('Platinado');
                showToast('Status atualizado para Platinado! Clique em Salvar para confirmar.', 'success');
              }}
            />
          )}

          {canReview && currentTab === 'reviews' && (
            <GameReviewsSection controller={reviewsController} rating={form.rating} disabled={isBusy} />
          )}
        </div>

        <div className={styles.footer}>
          <Button variant="primary" onClick={() => void handleSubmit()} fullWidth disabled={isBusy} className={styles.gradientSaveBtn}>
            {isSaving ? t('modal.saving') : t('modal.save')}
          </Button>
          <button type="button" className={styles.removeButton} onClick={() => confirmRemoveModal.open()} disabled={isBusy}>
            {isRemoving ? t('modal.removing') : t('modal.remove')}
          </button>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmRemoveModal.isOpen}
        title="Remover Jogo"
        message={`Tem certeza que deseja remover "${game.title}" da sua biblioteca? Esta ação não pode ser desfeita.`}
        confirmText="Sim, remover"
        cancelText="Cancelar"
        isDestructive
        onConfirm={() => void handleConfirmRemove()}
        onCancel={confirmRemoveModal.close}
      />
    </Modal>
  );
}
