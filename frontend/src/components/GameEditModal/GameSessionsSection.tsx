import { useState } from 'react';
import { CalendarDays, Clock, Sparkles } from 'lucide-react';
import Button from '@/components/Shared/Button/Button';
import ConfirmModal from '@/components/Shared/ConfirmModal/ConfirmModal';
import styles from './GameEditModal.module.css';
import ReviewMarkdown from './ReviewMarkdown';
import { formatDurationMinutes, type GameSessionsController } from './useGameSessions';

interface Props {
  controller: GameSessionsController;
  disabled: boolean;
}

const formatSessionDate = (dateStr: string) => {
  const [year, month, day] = dateStr.split('-');
  if (!year || !month || !day) return dateStr;
  return `${day}/${month}/${year}`;
};

export default function GameSessionsSection({ controller, disabled }: Props) {
  const [sessionIdToDelete, setSessionIdToDelete] = useState<string | null>(null);

  const confirmDelete = async () => {
    if (!sessionIdToDelete) return;
    await controller.remove(sessionIdToDelete);
    setSessionIdToDelete(null);
  };

  return (
    <div className={styles.sessionsWrapper}>
      <div className={styles.sessionsSummaryBar}>
        <span className={styles.sessionsSummaryTitle}>
          {controller.sessions.length === 1
            ? '1 sessão registrada'
            : `${controller.sessions.length} sessões registradas`}
        </span>
        {controller.totalMinutes > 0 && (
          <span className={styles.sessionsSummaryDuration}>
            <Clock aria-hidden="true" size={14} />
            {formatDurationMinutes(controller.totalMinutes)} no diário
          </span>
        )}
      </div>

      {controller.latestSession && !controller.editingSessionId && (
        <div className={styles.lastSessionRecap}>
          <div className={styles.lastSessionHeader}>
            <span className={styles.lastSessionBadge}>
              <Sparkles aria-hidden="true" size={13} />
              Última sessão (onde você parou)
            </span>
            <span className={styles.lastSessionMeta}>
              {formatSessionDate(controller.latestSession.played_on)}
              {` • ${formatDurationMinutes(controller.latestSession.duration_minutes)}`}
            </span>
          </div>
          {controller.latestSession.notes ? (
            <ReviewMarkdown markdown={controller.latestSession.notes} className={styles.timelineContent} />
          ) : (
            <p className={styles.sessionEmptyNote}>Sem anotações registradas nesta sessão.</p>
          )}
        </div>
      )}

      <div id="session-form-anchor" className={styles.reviewFormBox}>
        <h4 className={styles.reviewFormTitle}>
          {controller.editingSessionId ? 'Editar Sessão' : 'Registrar Nova Sessão'}
        </h4>

        <div className={styles.sessionInputsGrid}>
          <label className={styles.sessionField}>
            <span className={styles.dateLabel}>Data</span>
            <input
              type="date"
              className={styles.dateInputField}
              value={controller.playedOn}
              onChange={(event) => controller.setPlayedOn(event.target.value)}
              disabled={disabled}
            />
          </label>

          <label className={styles.sessionField}>
            <span className={styles.dateLabel}>Horas</span>
            <input
              type="number"
              min={0}
              max={24}
              inputMode="numeric"
              className={styles.dateInputField}
              value={controller.hoursInput}
              onChange={(event) => controller.setHoursInput(event.target.value)}
              disabled={disabled}
            />
          </label>

          <label className={styles.sessionField}>
            <span className={styles.dateLabel}>Minutos</span>
            <input
              type="number"
              min={0}
              max={59}
              inputMode="numeric"
              className={styles.dateInputField}
              value={controller.minutesInput}
              onChange={(event) => controller.setMinutesInput(event.target.value)}
              disabled={disabled}
            />
          </label>
        </div>

        <textarea
          className={`${styles.reviewTextarea} scrollbar-visualmemory`}
          value={controller.notes}
          onChange={(event) => controller.setNotes(event.target.value)}
          placeholder="O que você fez nesta sessão? O que chamou atenção, como se sentiu ou o que quer lembrar para a próxima vez... (suporta Markdown)"
          rows={4}
          disabled={disabled}
        />

        {!controller.editingSessionId && (
          <label className={styles.sessionSyncCheckbox}>
            <input
              type="checkbox"
              checked={controller.syncToTotal}
              onChange={(event) => controller.setSyncToTotal(event.target.checked)}
              disabled={disabled}
            />
            <span>Somar duração ao total de horas jogadas</span>
          </label>
        )}

        <div className={styles.reviewFormActionButtons}>
          <Button
            variant="primary"
            onClick={() => void controller.save()}
            disabled={disabled || controller.parsedDurationMinutes < 1}
          >
            {controller.editingSessionId ? 'Salvar Alterações' : 'Registrar Sessão'}
          </Button>
          {controller.editingSessionId && (
            <Button variant="ghost" onClick={controller.cancelEditing} disabled={disabled}>
              Cancelar
            </Button>
          )}
        </div>
      </div>

      <div className={styles.timelineList}>
        <div className={styles.reviewsHistoryHeader}>
          <span className={styles.reviewsHistoryTitle}>
            Histórico de Sessões ({controller.sessions.length})
          </span>
        </div>

        {controller.isLoading ? (
          <div className={styles.reviewsLoadingMessage}>Carregando sessões...</div>
        ) : controller.sessions.length === 0 ? (
          <div className={styles.noReviewsMessage}>
            Nenhuma sessão registrada ainda. Registre sua primeira sessão acima para montar seu diário!
          </div>
        ) : (
          <div className={styles.timelineContainer}>
            {controller.sessions.map((session) => (
              <div key={session.id} className={styles.timelineItem}>
                <div className={styles.timelinePoint} />
                <div className={styles.timelineCard}>
                  <div className={styles.timelineCardHeader}>
                    <div className={styles.sessionCardBadges}>
                      <span className={styles.timelineRatingBadge}>
                        <Clock aria-hidden="true" size={13} />
                        {formatDurationMinutes(session.duration_minutes)}
                      </span>
                      <span className={styles.sessionDateBadge}>
                        <CalendarDays aria-hidden="true" size={13} />
                        {formatSessionDate(session.played_on)}
                      </span>
                    </div>
                    <div className={styles.timelineActions}>
                      <button
                        type="button"
                        className={styles.timelineActionBtn}
                        onClick={() => controller.startEditing(session)}
                        disabled={disabled}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className={`${styles.timelineActionBtn} ${styles.timelineActionBtnDelete}`}
                        onClick={() => setSessionIdToDelete(session.id)}
                        disabled={disabled}
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                  {session.notes ? (
                    <ReviewMarkdown markdown={session.notes} className={styles.timelineContent} />
                  ) : (
                    <p className={styles.sessionEmptyNote}>Sem anotações registradas.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={sessionIdToDelete !== null}
        title="Excluir Sessão"
        message="Tem certeza que deseja excluir esta sessão do histórico? Se ela foi somada às horas totais, o tempo será revertido."
        confirmText="Sim, excluir"
        cancelText="Cancelar"
        isDestructive
        onConfirm={() => void confirmDelete()}
        onCancel={() => setSessionIdToDelete(null)}
      />
    </div>
  );
}
