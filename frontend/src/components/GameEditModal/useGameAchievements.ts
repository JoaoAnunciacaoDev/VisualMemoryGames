import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  achievementKeys,
  bulkCreateGameAchievements,
  computeAchievementSummary,
  createGameAchievement,
  deleteGameAchievement,
  syncSteamAchievements,
  updateGameAchievement,
  userGameAchievementsQuery,
  type AchievementListData,
  type UpdateAchievementInput,
} from '@/features/achievements/queries';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import type {
  AchievementContentScope,
  AchievementPlayMode,
  UserGameAchievement,
} from '@/types';
import { getApiErrorMessage } from '@/utils/apiError';

export type StatusFilter = 'all' | 'locked' | 'unlocked';
export type ScopeFilter = 'all' | AchievementContentScope;
export type ModeFilter = 'all' | AchievementPlayMode;

const EMPTY_ACHIEVEMENTS: UserGameAchievement[] = [];

const NEXT_PLAY_MODE: Record<AchievementPlayMode, AchievementPlayMode> = {
  singleplayer: 'coop',
  coop: 'multiplayer',
  multiplayer: 'singleplayer',
};

function parseSteamAppId(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const urlMatch = trimmed.match(/\/app\/(\d+)/);
  const digits = urlMatch?.[1] ?? (/^\d+$/.test(trimmed) ? trimmed : undefined);
  return digits ? Number.parseInt(digits, 10) : undefined;
}

export function useGameAchievements({
  userGameId,
  enabled,
}: {
  userGameId: string;
  enabled: boolean;
}) {
  const { showToast } = useToast();
  const { steamLanguage } = useI18n();
  const queryClient = useQueryClient();
  const achievementsQuery = useQuery({
    ...userGameAchievementsQuery(userGameId),
    enabled,
  });

  // Filtros
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');

  // Formulário manual / edição / lote
  const [showAddForm, setShowAddForm] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [contentScope, setContentScope] = useState<AchievementContentScope>('base');
  const [dlcName, setDlcName] = useState('');
  const [playMode, setPlayMode] = useState<AchievementPlayMode>('singleplayer');

  // AppID manual opcional caso busca automática não encontre
  const [showAppIdInput, setShowAppIdInput] = useState(false);
  const [manualAppId, setManualAppId] = useState('');

  const updateCacheItems = (updater: (items: UserGameAchievement[]) => UserGameAchievement[]) => {
    queryClient.setQueryData<AchievementListData>(
      achievementKeys.forGame(userGameId),
      (current) => {
        const nextItems = updater(current?.items ?? []);
        return {
          items: nextItems,
          summary: computeAchievementSummary(nextItems),
          steam_appid: current?.steam_appid ?? null,
        };
      },
    );
  };

  const createMutation = useMutation({
    mutationFn: createGameAchievement,
    onSuccess: (created) => {
      updateCacheItems((items) => [...items, created]);
    },
  });

  const bulkCreateMutation = useMutation({
    mutationFn: bulkCreateGameAchievements,
    onSuccess: (createdItems) => {
      updateCacheItems((items) => [...items, ...createdItems]);
    },
  });

  const updateMutation = useMutation({
    mutationFn: updateGameAchievement,
    onMutate: async ({ achievementId, input }) => {
      await queryClient.cancelQueries({ queryKey: achievementKeys.forGame(userGameId) });
      const previous = queryClient.getQueryData<AchievementListData>(
        achievementKeys.forGame(userGameId),
      );
      updateCacheItems((items) =>
        items.map((item) =>
          item.id === achievementId
            ? {
              ...item,
              ...input,
              dlc_name:
                (input.content_scope ?? item.content_scope) === 'base'
                  ? null
                  : (input.dlc_name !== undefined ? input.dlc_name : item.dlc_name),
            }
            : item,
        ),
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(achievementKeys.forGame(userGameId), context.previous);
      }
      showToast('Erro ao atualizar conquista.', 'error');
    },
    onSuccess: (updated) => {
      updateCacheItems((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteGameAchievement,
    onSuccess: (_res, { achievementId }) => {
      updateCacheItems((items) => items.filter((item) => item.id !== achievementId));
    },
  });

  const syncSteamMutation = useMutation({
    mutationFn: syncSteamAchievements,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: achievementKeys.forGame(userGameId) });
      setShowAppIdInput(false);
      setManualAppId('');
      const parts = [];
      if (result.added_count > 0) parts.push(`${result.added_count} importada(s)`);
      if (result.updated_count > 0) parts.push(`${result.updated_count} atualizada(s)`);
      const detail = parts.length > 0 ? parts.join(', ') : 'Tudo já estava sincronizado';
      showToast(`Steam sincronizada: ${detail}.`, 'success');
    },
    onError: (error) => {
      setShowAppIdInput(true);
      showToast(
        getApiErrorMessage(error, 'Não foi possível importar conquistas da Steam.'),
        'error',
      );
    },
  });

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setContentScope('base');
    setDlcName('');
    setPlayMode('singleplayer');
    setBulkText('');
    setShowAddForm(false);
    setBulkMode(false);
  };

  const saveManual = async () => {
    if (bulkMode) {
      const lines = bulkText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length === 0) {
        showToast('Cole ao menos uma conquista (uma por linha).', 'error');
        return;
      }
      const items = lines.slice(0, 100).map((line) => {
        const [rawName, ...rest] = line.split(/\s+-\s+|\s*\|\s*/);
        return {
          name: rawName.trim().slice(0, 200),
          description: rest.join(' - ').trim() || null,
          content_scope: contentScope,
          dlc_name: contentScope === 'dlc' ? dlcName.trim() || null : null,
          play_mode: playMode,
        };
      });
      try {
        await bulkCreateMutation.mutateAsync({ userGameId, items });
        showToast(`${items.length} conquista(s) adicionada(s)!`, 'success');
        resetForm();
      } catch {
        showToast('Erro ao adicionar conquistas em lote.', 'error');
      }
      return;
    }

    if (!name.trim()) {
      showToast('Informe o nome da conquista.', 'error');
      return;
    }

    try {
      if (editingId) {
        await updateMutation.mutateAsync({
          userGameId,
          achievementId: editingId,
          input: {
            name: name.trim(),
            description: description.trim() || null,
            content_scope: contentScope,
            dlc_name: contentScope === 'dlc' ? dlcName.trim() || null : null,
            play_mode: playMode,
          },
        });
        showToast('Conquista atualizada!', 'success');
      } else {
        await createMutation.mutateAsync({
          userGameId,
          input: {
            name: name.trim(),
            description: description.trim() || null,
            content_scope: contentScope,
            dlc_name: contentScope === 'dlc' ? dlcName.trim() || null : null,
            play_mode: playMode,
          },
        });
        showToast('Conquista adicionada!', 'success');
      }
      resetForm();
    } catch {
      showToast('Erro ao salvar conquista.', 'error');
    }
  };

  const startEditing = (achievement: UserGameAchievement) => {
    setEditingId(achievement.id);
    setName(achievement.name);
    setDescription(achievement.description ?? '');
    setContentScope(achievement.content_scope);
    setDlcName(achievement.dlc_name ?? '');
    setPlayMode(achievement.play_mode);
    setBulkMode(false);
    setShowAddForm(true);
  };

  const toggleUnlocked = (achievement: UserGameAchievement) => {
    updateMutation.mutate({
      userGameId,
      achievementId: achievement.id,
      input: { is_unlocked: !achievement.is_unlocked },
    });
  };

  const cycleScope = (achievement: UserGameAchievement) => {
    const nextScope: AchievementContentScope = achievement.content_scope === 'base' ? 'dlc' : 'base';
    const input: UpdateAchievementInput = { content_scope: nextScope };
    updateMutation.mutate({ userGameId, achievementId: achievement.id, input });
  };

  const cyclePlayMode = (achievement: UserGameAchievement) => {
    updateMutation.mutate({
      userGameId,
      achievementId: achievement.id,
      input: { play_mode: NEXT_PLAY_MODE[achievement.play_mode] },
    });
  };

  const remove = async (achievementId: string) => {
    try {
      await deleteMutation.mutateAsync({ userGameId, achievementId });
      showToast('Conquista excluída.', 'success');
      if (editingId === achievementId) resetForm();
    } catch {
      showToast('Erro ao excluir conquista.', 'error');
    }
  };

  const triggerSteamSync = () => {
    const parsedAppId = parseSteamAppId(manualAppId);
    syncSteamMutation.mutate({ userGameId, steamAppId: parsedAppId, language: steamLanguage });
  };

  const items = achievementsQuery.data?.items ?? EMPTY_ACHIEVEMENTS;
  const summary = achievementsQuery.data?.summary ?? computeAchievementSummary(items);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter === 'locked' && item.is_unlocked) return false;
      if (statusFilter === 'unlocked' && !item.is_unlocked) return false;
      if (scopeFilter !== 'all' && item.content_scope !== scopeFilter) return false;
      if (modeFilter !== 'all' && item.play_mode !== modeFilter) return false;
      if (q) {
        const inName = item.name.toLowerCase().includes(q);
        const inDesc = (item.description ?? '').toLowerCase().includes(q);
        const inDlc = (item.dlc_name ?? '').toLowerCase().includes(q);
        if (!inName && !inDesc && !inDlc) return false;
      }
      return true;
    });
  }, [items, modeFilter, scopeFilter, search, statusFilter]);

  return {
    items,
    filteredItems,
    summary,
    isLoading: enabled && achievementsQuery.isPending,
    isMutating:
      createMutation.isPending
      || bulkCreateMutation.isPending
      || deleteMutation.isPending
      || syncSteamMutation.isPending,
    isSyncingSteam: syncSteamMutation.isPending,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    scopeFilter,
    setScopeFilter,
    modeFilter,
    setModeFilter,
    showAddForm,
    setShowAddForm,
    bulkMode,
    setBulkMode,
    bulkText,
    setBulkText,
    editingId,
    name,
    setName,
    description,
    setDescription,
    contentScope,
    setContentScope,
    dlcName,
    setDlcName,
    playMode,
    setPlayMode,
    showAppIdInput,
    setShowAppIdInput,
    manualAppId,
    setManualAppId,
    saveManual,
    startEditing,
    cancelForm: resetForm,
    toggleUnlocked,
    cycleScope,
    cyclePlayMode,
    remove,
    triggerSteamSync,
  };
}

export type GameAchievementsController = ReturnType<typeof useGameAchievements>;
