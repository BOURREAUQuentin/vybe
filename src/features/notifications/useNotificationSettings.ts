import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthContext';

import {
  fetchNotificationSettings,
  updateNotificationSetting,
  type NotificationSettingKey,
  type NotificationSettings,
} from './api';

// Clé de cache du compte : ['me', userId, …] (effacée à la déconnexion).
export const notificationKeys = {
  settings: (userId: string | null) => ['me', userId, 'notifications', 'settings'] as const,
};

export function useNotificationSettings() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: notificationKeys.settings(userId),
    queryFn: fetchNotificationSettings,
    enabled: userId !== null,
  });
}

/** Change un interrupteur : mise à jour immédiate de l'écran, retour à l'état précédent en cas d'échec. */
export function useUpdateNotificationSetting() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const key = notificationKeys.settings(userId);

  return useMutation({
    mutationFn: ({ setting, value }: { setting: NotificationSettingKey; value: boolean }) =>
      updateNotificationSetting(setting, value),
    onMutate: async ({ setting, value }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<NotificationSettings>(key);
      if (previous) queryClient.setQueryData<NotificationSettings>(key, { ...previous, [setting]: value });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(key, context?.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
