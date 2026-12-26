import { queryOptions } from '@tanstack/react-query';
import api, { API_BASE_URL } from '@/services/api';
import { blobToDataUrl } from './imageCompression';

export interface BoardImageMetadata {
  url: string;
  size_bytes: number;
  mime_type: string;
}

export interface BoardSceneJson {
  elements: Record<string, unknown>[];
  appState?: Record<string, unknown>;
}

export interface BoardData {
  user_game_id: string;
  game_title: string;
  scene_json: BoardSceneJson;
  images_metadata: Record<string, BoardImageMetadata>;
  images_total_bytes: number;
  images_quota_bytes: number;
  version: number;
  updated_at: string | null;
  read_only?: boolean;
}

export interface BoardImageUploadResult {
  file_id: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  images_total_bytes: number;
  images_quota_bytes: number;
}

export interface ExcalidrawBinaryFile {
  id: string;
  mimeType: string;
  dataURL: string;
  created: number;
}

export const boardKeys = {
  all: ['boards'] as const,
  forGame: (userGameId: string) => [...boardKeys.all, userGameId] as const,
};

export const userGameBoardQuery = (userGameId: string) => queryOptions({
  queryKey: boardKeys.forGame(userGameId),
  queryFn: async () => (await api.get<BoardData>(`/user-games/${userGameId}/board`)).data,
  refetchOnWindowFocus: false,
});

export async function saveUserGameBoard({
  userGameId,
  sceneJson,
  expectedVersion,
}: {
  userGameId: string;
  sceneJson: BoardSceneJson;
  expectedVersion?: number;
}): Promise<BoardData> {
  const response = await api.put<BoardData>(`/user-games/${userGameId}/board`, {
    scene_json: sceneJson,
    expected_version: expectedVersion && expectedVersion > 0 ? expectedVersion : undefined,
  });
  return response.data;
}

export async function uploadBoardImage({
  userGameId,
  fileId,
  blob,
  mimeType,
}: {
  userGameId: string;
  fileId: string;
  blob: Blob;
  mimeType: string;
}): Promise<BoardImageUploadResult> {
  const extension = mimeType.includes('webp')
    ? 'webp'
    : mimeType.includes('jpeg')
      ? 'jpg'
      : mimeType.includes('gif')
        ? 'gif'
        : 'png';
  const formData = new FormData();
  formData.append('file_id', fileId);
  formData.append('image_file', blob, `${fileId}.${extension}`);

  const response = await api.post<BoardImageUploadResult>(
    `/user-games/${userGameId}/board/images`,
    formData,
  );
  return response.data;
}

export async function deleteUserGameBoard(userGameId: string): Promise<void> {
  await api.delete(`/user-games/${userGameId}/board`);
}

export function sanitizeSceneForCloud(
  elements: readonly Record<string, unknown>[],
  appState?: Record<string, unknown>,
): BoardSceneJson {
  const activeElements = elements.filter((el) => !el.isDeleted);
  const rawBg = appState?.viewBackgroundColor;
  const viewBackgroundColor =
    typeof rawBg === 'string' && rawBg.toLowerCase() !== '#161822' ? rawBg : '#ffffff';
  return {
    elements: activeElements,
    appState: {
      viewBackgroundColor,
      gridModeEnabled:
        typeof appState?.gridModeEnabled === 'boolean' ? appState.gridModeEnabled : true,
      gridSize: typeof appState?.gridSize === 'number' ? appState.gridSize : 20,
      objectsSnapModeEnabled:
        typeof appState?.objectsSnapModeEnabled === 'boolean'
          ? appState.objectsSnapModeEnabled
          : true,
    },
  };
}

export function resolveBoardImageUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return new URL(url, API_BASE_URL).toString();
}

export async function rehydrateBoardFiles(
  imagesMetadata: Record<string, BoardImageMetadata>,
): Promise<Record<string, ExcalidrawBinaryFile>> {
  const entries = Object.entries(imagesMetadata);
  if (entries.length === 0) return {};

  const results = await Promise.all(
    entries.map(async ([fileId, meta]) => {
      try {
        const response = await fetch(resolveBoardImageUrl(meta.url));
        if (!response.ok) return null;
        const blob = await response.blob();
        const dataURL = await blobToDataUrl(blob);
        return [
          fileId,
          {
            id: fileId,
            mimeType: meta.mime_type || blob.type || 'image/webp',
            dataURL,
            created: Date.now(),
          },
        ] as const;
      } catch {
        return null;
      }
    }),
  );

  const files: Record<string, ExcalidrawBinaryFile> = {};
  for (const item of results) {
    if (item) {
      files[item[0]] = item[1];
    }
  }
  return files;
}

export function exportExcalidrawFile(
  gameTitle: string,
  elements: readonly Record<string, unknown>[],
  appState: Record<string, unknown> | undefined,
  files: Record<string, ExcalidrawBinaryFile>,
) {
  const payload = {
    type: 'excalidraw',
    version: 2,
    source: 'https://visualmemory.app',
    elements: elements.filter((el) => !el.isDeleted),
    appState: {
      viewBackgroundColor:
        typeof appState?.viewBackgroundColor === 'string' && appState.viewBackgroundColor.toLowerCase() !== '#161822'
          ? appState.viewBackgroundColor
          : '#ffffff',
      gridModeEnabled:
        typeof appState?.gridModeEnabled === 'boolean' ? appState.gridModeEnabled : true,
      gridSize: typeof appState?.gridSize === 'number' ? appState.gridSize : 20,
      objectsSnapModeEnabled:
        typeof appState?.objectsSnapModeEnabled === 'boolean'
          ? appState.objectsSnapModeEnabled
          : true,
    },
    files,
  };
  const slug = gameTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'lousa';
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slug}-lousa.excalidraw`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
