import { queryOptions } from '@tanstack/react-query';
import api from '@/services/api';
import type {
  AchievementContentScope,
  AchievementPlayMode,
  UserGameAchievement,
} from '@/types';

export interface AchievementSummary {
  total: number;
  unlocked: number;
  base_total: number;
  base_unlocked: number;
  dlc_total: number;
  dlc_unlocked: number;
}

export interface AchievementListData {
  items: UserGameAchievement[];
  summary: AchievementSummary;
  steam_appid: number | null;
}

export interface CreateAchievementInput {
  name: string;
  description: string | null;
  is_unlocked?: boolean;
  content_scope: AchievementContentScope;
  dlc_name: string | null;
  play_mode: AchievementPlayMode;
}

export interface UpdateAchievementInput {
  name?: string;
  description?: string | null;
  is_unlocked?: boolean;
  content_scope?: AchievementContentScope;
  dlc_name?: string | null;
  play_mode?: AchievementPlayMode;
}

export interface SteamAchievementSyncResult {
  steam_appid: number;
  added_count: number;
  updated_count: number;
  synced_player_progress: boolean;
  summary: AchievementSummary;
}

export const achievementKeys = {
  all: ['achievements'] as const,
  forGame: (userGameId: string) => [...achievementKeys.all, userGameId] as const,
};

export const userGameAchievementsQuery = (userGameId: string) => queryOptions({
  queryKey: achievementKeys.forGame(userGameId),
  queryFn: async () =>
    (await api.get<AchievementListData>(`/user-games/${userGameId}/achievements`)).data,
});

export function computeAchievementSummary(items: UserGameAchievement[]): AchievementSummary {
  let unlocked = 0;
  let baseTotal = 0;
  let baseUnlocked = 0;
  let dlcTotal = 0;
  let dlcUnlocked = 0;
  for (const item of items) {
    if (item.is_unlocked) unlocked += 1;
    if (item.content_scope === 'dlc') {
      dlcTotal += 1;
      if (item.is_unlocked) dlcUnlocked += 1;
    } else {
      baseTotal += 1;
      if (item.is_unlocked) baseUnlocked += 1;
    }
  }
  return {
    total: items.length,
    unlocked,
    base_total: baseTotal,
    base_unlocked: baseUnlocked,
    dlc_total: dlcTotal,
    dlc_unlocked: dlcUnlocked,
  };
}

export async function createGameAchievement({
  userGameId,
  input,
}: {
  userGameId: string;
  input: CreateAchievementInput;
}): Promise<UserGameAchievement> {
  const response = await api.post<UserGameAchievement>(
    `/user-games/${userGameId}/achievements`,
    input,
  );
  return response.data;
}

export async function bulkCreateGameAchievements({
  userGameId,
  items,
}: {
  userGameId: string;
  items: CreateAchievementInput[];
}): Promise<UserGameAchievement[]> {
  const response = await api.post<UserGameAchievement[]>(
    `/user-games/${userGameId}/achievements/bulk`,
    { items },
  );
  return response.data;
}

export async function updateGameAchievement({
  userGameId,
  achievementId,
  input,
}: {
  userGameId: string;
  achievementId: string;
  input: UpdateAchievementInput;
}): Promise<UserGameAchievement> {
  const response = await api.put<UserGameAchievement>(
    `/user-games/${userGameId}/achievements/${achievementId}`,
    input,
  );
  return response.data;
}

export async function deleteGameAchievement({
  userGameId,
  achievementId,
}: {
  userGameId: string;
  achievementId: string;
}): Promise<void> {
  await api.delete(`/user-games/${userGameId}/achievements/${achievementId}`);
}

export async function syncSteamAchievements({
  userGameId,
  steamAppId,
  language = 'brazilian',
}: {
  userGameId: string;
  steamAppId?: number;
  language?: 'brazilian' | 'english';
}): Promise<SteamAchievementSyncResult> {
  const response = await api.post<SteamAchievementSyncResult>(
    `/user-games/${userGameId}/achievements/sync-steam`,
    steamAppId ? { steam_appid: steamAppId, language } : { language },
  );
  return response.data;
}
