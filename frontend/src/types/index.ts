export interface GameResult {
  external_id: number | null;
  source?: 'igdb' | 'rawg' | 'catalog' | null;
  title: string;
  cover_url: string | null;
  release_year: number | null;
  platforms: string[];
  genres: string[];
}

export interface LibraryGame {
  id: string;
  game_id: string;
  external_id: number | null;
  title: string;
  cover_url: string | null;
  release_year: number | null;
  rating: number | null;
  status: string;
  started_at: string | null;
  finished_at: string | null;
  acquired_at: string | null;
  platinum_at: string |null;
  hours_played: number | null;
  store: string | null;
  custom_cover_url: string | null;
  favorite: boolean;
  notes: string | null;
  is_manual: boolean;
  platforms: string[];
  genres: string[];
}

export interface GameItem {
  id: string;
  title: string;
  coverUrl: string | undefined;
  itemId?: string;
}

export interface Tier {
  id: string;
  label: string;
  color: string;
}

export interface CustomList {
  id: string;
  name: string;
  games: { id: string; title: string; cover_url: string | null }[];
}

export interface TierItem {
  id: string;
  game_id: string;
  order_index: number;
  game?: {
    id: string;
    title: string;
    cover_url: string | null;
    custom_cover_url?: string | null;
  };
}

export interface TierCategory {
  id: string;
  name: string;
  color: string;
  items: TierItem[];
}

export interface TierListSummary {
  id: string;
  title: string;
  is_public: boolean;
  categories: TierCategory[];
}

export interface GameInList {
  id: string;
  title: string;
  cover_url: string | null;
  external_id: number;
}

export interface GameDisplay {
  title: string;
  coverUrl: string | null;
  releaseYear: number | null;
  platforms: string[];
  genres: string[];
}

export interface User {
  id: string;
  username: string;
  email: string;
  is_public: boolean;
  sessions_public?: boolean;
  achievements_public?: boolean;
  is_admin: boolean;
  is_deleted: boolean;
  created_at?: string;
  last_active_at?: string;
  games_count?: number;
}

export interface UserGameReview {
  id: string;
  user_game_id: string;
  rating: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserGameSession {
  id: string;
  user_game_id: string;
  played_on: string;
  duration_minutes: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type AchievementContentScope = 'base' | 'dlc';
export type AchievementPlayMode = 'singleplayer' | 'coop' | 'multiplayer';

export interface UserGameAchievement {
  id: string;
  user_game_id: string;
  external_key: string | null;
  name: string;
  description: string | null;
  icon_url: string | null;
  is_unlocked: boolean;
  unlocked_at: string | null;
  content_scope: AchievementContentScope;
  dlc_name: string | null;
  play_mode: AchievementPlayMode;
  source: 'steam' | 'manual';
  created_at: string;
  updated_at: string;
}
