import { useState } from 'react';
import { Award, Check, Plus, RefreshCw, Search, Trophy } from 'lucide-react';
import Button from '@/components/Shared/Button/Button';
import ConfirmModal from '@/components/Shared/ConfirmModal/ConfirmModal';
import type { AchievementContentScope, AchievementPlayMode } from '@/types';
import styles from './GameEditModal.module.css';
import type {
  GameAchievementsController,
  ModeFilter,
  ScopeFilter,
  StatusFilter,
} from './useGameAchievements';

interface Props {
  controller: GameAchievementsController;
  currentStatus: string | null | undefined;
  disabled: boolean;
  onMarkPlatinized: () => void;
}

const MODE_LABELS: Record<AchievementPlayMode, string> = {
  singleplayer: 'Single',
  coop: 'Co-op',
  multiplayer: 'Multiplayer',
};

const SCOPE_LABELS: Record<AchievementContentScope, string> = {
  base: 'Jogo Base',
  dlc: 'DLC',
};

export default function GameAchievementsSection({
  controller,
  currentStatus,
  disabled,
  onMarkPlatinized,
}: Props) {
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const { summary } = controller;
  const percent = summary.total > 0 ? Math.round((summary.unlocked / summary.total) * 100) : 0;
  const remaining = Math.max(0, summary.total - summary.unlocked);
  const suggestPlatinum =
    summary.base_total > 0
    && summary.base_unlocked === summary.base_total
    && currentStatus !== 'Platinado';

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    await controller.remove(deleteTargetId);
    setDeleteTargetId(null);
  };

  return (
    <div className={styles.achievementsWrapper}>
      <div className={styles.achievementSummaryCard}>
        <div className={styles.achievementSummaryTop}>
          <div className={styles.achievementSummaryNumbers}>
            <Trophy aria-hidden="true" size={16} className={styles.trophyAccent} />
            <strong>
              {summary.unlocked} / {summary.total}
            </strong>
            <span className={styles.achievementPercent}>({percent}%)</span>
            {remaining > 0 && (
              <span className={styles.achievementRemaining}>
                • faltam {remaining}
              </span>
            )}
          </div>
          <div className={styles.achievementBreakdown}>
            <span>Base: {summary.base_unlocked}/{summary.base_total}</span>
            {summary.dlc_total > 0 && (
              <span>DLC: {summary.dlc_unlocked}/{summary.dlc_total}</span>
            )}
          </div>
        </div>
        <div className={styles.achievementProgressTrack} aria-hidden="true">
          <div
            className={styles.achievementProgressFill}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {suggestPlatinum && (
        <div className={styles.platinumSuggestionBanner} role="status">
          <div className={styles.platinumSuggestionText}>
            <Award aria-hidden="true" size={16} />
            <span>Você completou 100% das conquistas do Jogo Base!</span>
          </div>
          <Button variant="primary" onClick={onMarkPlatinized} disabled={disabled}>
            Marcar como Platinado
          </Button>
        </div>
      )}

      <div className={styles.achievementActionsBar}>
        <Button
          variant="primary"
          onClick={controller.triggerSteamSync}
          disabled={disabled || controller.isSyncingSteam}
        >
          <RefreshCw
            aria-hidden="true"
            size={14}
            className={controller.isSyncingSteam ? styles.spinningIcon : undefined}
          />
          {controller.isSyncingSteam ? 'Sincronizando...' : 'Importar / Sincronizar Steam'}
        </Button>

        <Button
          variant="ghost"
          onClick={() => {
            if (controller.showAddForm) {
              controller.cancelForm();
            } else {
              controller.setShowAddForm(true);
            }
          }}
          disabled={disabled}
        >
          <Plus aria-hidden="true" size={14} />
          {controller.showAddForm ? 'Fechar formulário' : 'Nova Conquista'}
        </Button>
      </div>

      {controller.showAppIdInput && (
        <div className={styles.steamAppIdBox}>
          <span className={styles.dateLabel}>
            AppID ou link da loja Steam (opcional se a busca automática não encontrar)
          </span>
          <div className={styles.steamAppIdRow}>
            <input
              type="text"
              className={styles.dateInputField}
              placeholder="Ex: 1245620 ou https://store.steampowered.com/app/1245620"
              value={controller.manualAppId}
              onChange={(event) => controller.setManualAppId(event.target.value)}
              disabled={disabled || controller.isSyncingSteam}
            />
            <Button
              variant="primary"
              onClick={controller.triggerSteamSync}
              disabled={disabled || controller.isSyncingSteam || !controller.manualAppId.trim()}
            >
              Buscar
            </Button>
          </div>
        </div>
      )}

      {controller.showAddForm && (
        <div className={styles.reviewFormBox}>
          <div className={styles.achievementFormHeader}>
            <h4 className={styles.reviewFormTitle}>
              {controller.editingId ? 'Editar Conquista' : 'Adicionar Conquista Manual'}
            </h4>
            {!controller.editingId && (
              <button
                type="button"
                className={styles.toggleHistoryBtn}
                onClick={() => controller.setBulkMode(!controller.bulkMode)}
              >
                {controller.bulkMode ? 'Modo individual' : 'Adicionar várias (em lote)'}
              </button>
            )}
          </div>

          {controller.bulkMode ? (
            <textarea
              className={`${styles.reviewTextarea} scrollbar-visualmemory`}
              rows={4}
              placeholder={'Uma conquista por linha (formato: Nome - Descrição)\nEx:\nLorde Prístino - Alcance o final principal\nCaçador de Dragões - Derrote todos os dragões'}
              value={controller.bulkText}
              onChange={(event) => controller.setBulkText(event.target.value)}
              disabled={disabled}
            />
          ) : (
            <>
              <input
                type="text"
                className={styles.dateInputField}
                placeholder="Nome da conquista"
                value={controller.name}
                onChange={(event) => controller.setName(event.target.value)}
                maxLength={200}
                disabled={disabled}
              />
              <textarea
                className={`${styles.reviewTextarea} scrollbar-visualmemory`}
                rows={2}
                placeholder="Descrição ou dica para desbloquear (opcional)"
                value={controller.description}
                onChange={(event) => controller.setDescription(event.target.value)}
                disabled={disabled}
              />
            </>
          )}

          <div className={styles.achievementFormSelects}>
            <label className={styles.sessionField}>
              <span className={styles.dateLabel}>Conteúdo</span>
              <select
                className={styles.gridSelect}
                value={controller.contentScope}
                onChange={(event) =>
                  controller.setContentScope(event.target.value as AchievementContentScope)
                }
                disabled={disabled}
              >
                <option value="base">Jogo Base</option>
                <option value="dlc">DLC</option>
              </select>
            </label>

            <label className={styles.sessionField}>
              <span className={styles.dateLabel}>Modo</span>
              <select
                className={styles.gridSelect}
                value={controller.playMode}
                onChange={(event) =>
                  controller.setPlayMode(event.target.value as AchievementPlayMode)
                }
                disabled={disabled}
              >
                <option value="singleplayer">Singleplayer</option>
                <option value="coop">Co-op</option>
                <option value="multiplayer">Multiplayer</option>
              </select>
            </label>

            {controller.contentScope === 'dlc' && (
              <label className={styles.sessionField}>
                <span className={styles.dateLabel}>Nome da DLC (opcional)</span>
                <input
                  type="text"
                  className={styles.dateInputField}
                  placeholder="Ex: Shadow of the Erdtree"
                  value={controller.dlcName}
                  onChange={(event) => controller.setDlcName(event.target.value)}
                  maxLength={100}
                  disabled={disabled}
                />
              </label>
            )}
          </div>

          <div className={styles.reviewFormActionButtons}>
            <Button variant="primary" onClick={() => void controller.saveManual()} disabled={disabled}>
              {controller.editingId
                ? 'Salvar Alterações'
                : controller.bulkMode
                  ? 'Adicionar em Lote'
                  : 'Adicionar Conquista'}
            </Button>
            <Button variant="ghost" onClick={controller.cancelForm} disabled={disabled}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {controller.items.length > 0 && (
        <div className={styles.achievementFiltersBox}>
          <div className={styles.achievementSearchWrapper}>
            <Search aria-hidden="true" size={14} className={styles.achievementSearchIcon} />
            <input
              type="text"
              className={styles.achievementSearchInput}
              placeholder="Buscar conquista por nome ou descrição..."
              value={controller.search}
              onChange={(event) => controller.setSearch(event.target.value)}
            />
          </div>

          <div className={styles.achievementFilterRow}>
            {(['all', 'locked', 'unlocked'] as StatusFilter[]).map((status) => (
              <button
                key={status}
                type="button"
                className={`${styles.achFilterChip} ${controller.statusFilter === status ? styles.achFilterChipActive : ''}`}
                onClick={() => controller.setStatusFilter(status)}
              >
                {status === 'all' ? 'Todas' : status === 'locked' ? 'Faltando' : 'Conquistadas'}
              </button>
            ))}

            <span className={styles.achFilterDivider} aria-hidden="true">|</span>

            {(['all', 'base', 'dlc'] as ScopeFilter[]).map((scope) => (
              <button
                key={scope}
                type="button"
                className={`${styles.achFilterChip} ${controller.scopeFilter === scope ? styles.achFilterChipActive : ''}`}
                onClick={() => controller.setScopeFilter(scope)}
              >
                {scope === 'all' ? 'Base + DLC' : scope === 'base' ? 'Jogo Base' : 'DLC'}
              </button>
            ))}

            <span className={styles.achFilterDivider} aria-hidden="true">|</span>

            {(['all', 'singleplayer', 'coop', 'multiplayer'] as ModeFilter[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`${styles.achFilterChip} ${controller.modeFilter === mode ? styles.achFilterChipActive : ''}`}
                onClick={() => controller.setModeFilter(mode)}
              >
                {mode === 'all' ? 'Todos modos' : MODE_LABELS[mode]}
              </button>
            ))}
          </div>
        </div>
      )}

      {controller.isLoading ? (
        <div className={styles.reviewsLoadingMessage}>Carregando conquistas...</div>
      ) : controller.items.length === 0 ? (
        <div className={styles.noReviewsMessage}>
          Nenhuma conquista cadastrada ainda. Clique em <strong>Importar / Sincronizar Steam</strong>{' '}
          ou adicione manualmente em <strong>Nova Conquista</strong>.
        </div>
      ) : controller.filteredItems.length === 0 ? (
        <div className={styles.noReviewsMessage}>
          Nenhuma conquista corresponde aos filtros selecionados.
        </div>
      ) : (
        <div className={styles.achievementsList}>
          {controller.filteredItems.map((achievement) => (
            <div
              key={achievement.id}
              className={`${styles.achievementItem} ${achievement.is_unlocked ? styles.achievementUnlocked : ''}`}
            >
              <button
                type="button"
                className={`${styles.achievementCheckBtn} ${achievement.is_unlocked ? styles.achievementCheckBtnDone : ''}`}
                onClick={() => controller.toggleUnlocked(achievement)}
                aria-label={
                  achievement.is_unlocked
                    ? `Desmarcar conquista ${achievement.name}`
                    : `Marcar conquista ${achievement.name} como concluída`
                }
                aria-pressed={achievement.is_unlocked}
              >
                {achievement.is_unlocked && <Check aria-hidden="true" size={14} />}
              </button>

              {achievement.icon_url ? (
                <img
                  src={achievement.icon_url}
                  alt=""
                  className={styles.achievementIcon}
                  loading="lazy"
                />
              ) : (
                <div className={styles.achievementIconFallback} aria-hidden="true">
                  <Trophy size={16} />
                </div>
              )}

              <div className={styles.achievementBody}>
                <div className={styles.achievementTitleRow}>
                  <span className={styles.achievementName}>{achievement.name}</span>
                  <div className={styles.achievementTags}>
                    <button
                      type="button"
                      className={`${styles.achTagBtn} ${achievement.content_scope === 'dlc' ? styles.achTagDlc : ''}`}
                      onClick={() => controller.cycleScope(achievement)}
                      title="Clique para alternar entre Jogo Base e DLC"
                    >
                      {achievement.dlc_name || SCOPE_LABELS[achievement.content_scope]}
                    </button>
                    <button
                      type="button"
                      className={`${styles.achTagBtn} ${achievement.play_mode !== 'singleplayer' ? styles.achTagOnline : ''}`}
                      onClick={() => controller.cyclePlayMode(achievement)}
                      title="Clique para alternar entre Single, Co-op e Multiplayer"
                    >
                      {MODE_LABELS[achievement.play_mode]}
                    </button>
                  </div>
                </div>
                {achievement.description && (
                  <p className={styles.achievementDesc}>{achievement.description}</p>
                )}
              </div>

              <div className={styles.achievementRowActions}>
                <button
                  type="button"
                  className={styles.timelineActionBtn}
                  onClick={() => controller.startEditing(achievement)}
                  disabled={disabled}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className={`${styles.timelineActionBtn} ${styles.timelineActionBtnDelete}`}
                  onClick={() => setDeleteTargetId(achievement.id)}
                  disabled={disabled}
                >
                  Excluir
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        isOpen={deleteTargetId !== null}
        title="Excluir Conquista"
        message="Tem certeza que deseja excluir esta conquista?"
        confirmText="Sim, excluir"
        cancelText="Cancelar"
        isDestructive
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
}
