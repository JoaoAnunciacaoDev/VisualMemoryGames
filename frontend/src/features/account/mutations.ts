import api from '@/services/api';

export async function updateAccountProfile({
  username,
  isPublic,
  sessionsPublic,
  achievementsPublic,
}: {
  username?: string;
  isPublic?: boolean;
  sessionsPublic?: boolean;
  achievementsPublic?: boolean;
}) {
  if (username !== undefined) await api.put('/users/me', { username });
  const visibilityPayload: Record<string, boolean> = {};
  if (isPublic !== undefined) visibilityPayload.is_public = isPublic;
  if (sessionsPublic !== undefined) visibilityPayload.sessions_public = sessionsPublic;
  if (achievementsPublic !== undefined) visibilityPayload.achievements_public = achievementsPublic;
  if (Object.keys(visibilityPayload).length > 0) {
    await api.patch('/users/me/visibility', visibilityPayload);
  }
}

export const changeAccountPassword = (input: { currentPassword: string; newPassword: string }) =>
  api.put('/users/me/password', {
    current_password: input.currentPassword,
    new_password: input.newPassword,
  });

export const deactivateAccount = (password: string) =>
  api.post('/users/me/deactivate', { password });
