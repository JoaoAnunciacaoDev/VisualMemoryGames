import { queryOptions } from '@tanstack/react-query';
import api from '@/services/api';
import { fetchAllPages } from '@/services/pagination';
import type { User } from '@/types';

export interface SystemStats {
  total_users: number;
  active_users: number;
  inactive_users: number;
  admin_users: number;
}

export interface AdminUserOverview {
  user: {
    id: string;
    username: string;
    email: string;
    is_public: boolean;
    sessions_public: boolean;
    achievements_public: boolean;
    is_admin: boolean;
    is_deleted: boolean;
  };
  counts: {
    games: number;
    tierlists: number;
    boards: number;
    sessions: number;
    achievements: number;
  };
  tierlists: Array<{ id: string; title: string; is_public: boolean }>;
  boards: Array<{
    user_game_id: string;
    game_title: string;
    images_total_bytes: number;
    updated_at: string | null;
  }>;
  games: Array<{
    id: string;
    title: string;
    status: string;
    rating: number | null;
    hours_played: number | null;
  }>;
}

export const adminKeys = {
  all: ['admin'] as const,
  dashboard: (search: string) => [...adminKeys.all, 'dashboard', search] as const,
  userOverview: (userId: string) => [...adminKeys.all, 'user-overview', userId] as const,
};

export const adminUserOverviewQuery = (userId: string | null) => queryOptions({
  queryKey: adminKeys.userOverview(userId ?? ''),
  queryFn: async () => (await api.get<AdminUserOverview>(`/admin/users/${userId}/overview`)).data,
  enabled: Boolean(userId),
});

export const adminDashboardQuery = (search: string) => queryOptions({
  queryKey: adminKeys.dashboard(search),
  queryFn: async () => {
    const [users, stats] = await Promise.all([
      fetchAllPages<User>(`/admin/users${search ? `?search=${encodeURIComponent(search)}` : ''}`),
      api.get<SystemStats>('/admin/stats'),
    ]);
    return { users, stats: stats.data };
  },
});

export const toggleUserActive = async (userId: string) =>
  (await api.post<{ is_deleted: boolean }>(`/admin/users/${userId}/toggle-active`)).data;

export const toggleUserAdmin = async (userId: string) =>
  (await api.post<{ is_admin: boolean }>(`/admin/users/${userId}/toggle-admin`)).data;

export const deleteUser = async (userId: string) => {
  await api.delete(`/admin/users/${userId}`);
};
