import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteGameSession,
  saveGameSession,
  sessionKeys,
  userGameSessionsQuery,
} from '@/features/sessions/queries';
import { useToast } from '@/hooks/useToast';
import type { UserGameSession } from '@/types';

const getTodayDateString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export function formatDurationMinutes(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}min`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}min`;
}

export function useGameSessions({
  userGameId,
  enabled,
  onHoursSynced,
}: {
  userGameId: string;
  enabled: boolean;
  onHoursSynced: (updatedHours: number | null) => void;
}) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const sessionsQuery = useQuery({
    ...userGameSessionsQuery(userGameId),
    enabled,
  });

  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [playedOn, setPlayedOn] = useState(getTodayDateString);
  const [hoursInput, setHoursInput] = useState('1');
  const [minutesInput, setMinutesInput] = useState('0');
  const [notes, setNotes] = useState('');
  const [syncToTotal, setSyncToTotal] = useState(true);

  const saveMutation = useMutation({
    mutationFn: saveGameSession,
    onSuccess: (saved) => {
      queryClient.setQueryData<UserGameSession[]>(sessionKeys.forGame(userGameId), (current = []) => {
        const exists = current.some((item) => item.id === saved.id);
        const updated = exists
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...current];
        return [...updated].sort((a, b) => {
          const byDate = b.played_on.localeCompare(a.played_on);
          return byDate !== 0 ? byDate : b.created_at.localeCompare(a.created_at);
        });
      });
      if (saved.updated_hours_played !== undefined) {
        onHoursSynced(saved.updated_hours_played);
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteGameSession,
    onSuccess: (result, variables) => {
      queryClient.setQueryData<UserGameSession[]>(
        sessionKeys.forGame(userGameId),
        (current = []) => current.filter((item) => item.id !== variables.sessionId),
      );
      if (result.updated_hours_played !== undefined) {
        onHoursSynced(result.updated_hours_played);
      }
    },
  });

  const parsedDurationMinutes = useMemo(() => {
    const parsedHours = Math.max(0, Number.parseInt(hoursInput || '0', 10) || 0);
    const parsedMinutes = Math.max(0, Number.parseInt(minutesInput || '0', 10) || 0);
    return parsedHours * 60 + parsedMinutes;
  }, [hoursInput, minutesInput]);

  const resetForm = () => {
    setEditingSessionId(null);
    setPlayedOn(getTodayDateString());
    setHoursInput('1');
    setMinutesInput('0');
    setNotes('');
    setSyncToTotal(true);
  };

  const save = async () => {
    if (!playedOn) {
      showToast('Informe a data da sessão.', 'error');
      return;
    }
    if (parsedDurationMinutes < 1 || parsedDurationMinutes > 1440) {
      showToast('Informe uma duração entre 1 minuto e 24 horas.', 'error');
      return;
    }

    try {
      await saveMutation.mutateAsync({
        userGameId,
        sessionId: editingSessionId ?? undefined,
        input: editingSessionId
          ? {
            played_on: playedOn,
            duration_minutes: parsedDurationMinutes,
            notes: notes.trim() || null,
          }
          : {
            played_on: playedOn,
            duration_minutes: parsedDurationMinutes,
            notes: notes.trim() || null,
            sync_to_total: syncToTotal,
          },
      });
      showToast(
        editingSessionId ? 'Sessão atualizada com sucesso!' : 'Sessão registrada com sucesso!',
        'success',
      );
      resetForm();
    } catch {
      showToast('Erro ao salvar sessão.', 'error');
    }
  };

  const startEditing = (session: UserGameSession) => {
    setEditingSessionId(session.id);
    setPlayedOn(session.played_on);
    setHoursInput(String(Math.floor(session.duration_minutes / 60)));
    setMinutesInput(String(session.duration_minutes % 60));
    setNotes(session.notes ?? '');
    document.getElementById('session-form-anchor')?.scrollIntoView({ behavior: 'smooth' });
  };

  const remove = async (sessionId: string) => {
    try {
      await deleteMutation.mutateAsync({ userGameId, sessionId });
      showToast('Sessão excluída com sucesso!', 'success');
      if (editingSessionId === sessionId) resetForm();
    } catch {
      showToast('Erro ao excluir sessão.', 'error');
    }
  };

  const sessions = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data]);
  const totalMinutes = useMemo(
    () => sessions.reduce((sum, item) => sum + item.duration_minutes, 0),
    [sessions],
  );

  return {
    sessions,
    latestSession: sessions[0] ?? null,
    totalMinutes,
    isLoading: enabled && sessionsQuery.isPending,
    isMutating: saveMutation.isPending || deleteMutation.isPending,
    editingSessionId,
    playedOn,
    setPlayedOn,
    hoursInput,
    setHoursInput,
    minutesInput,
    setMinutesInput,
    parsedDurationMinutes,
    notes,
    setNotes,
    syncToTotal,
    setSyncToTotal,
    save,
    startEditing,
    cancelEditing: resetForm,
    remove,
  };
}

export type GameSessionsController = ReturnType<typeof useGameSessions>;
