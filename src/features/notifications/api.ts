// Réglages des notifications (V1.4) : un interrupteur par type. Sans ligne en base, tout est activé.
// RLS : chacun ne lit et n'écrit que ses propres réglages ; user_id est rempli par la base.

import { supabase } from '@/lib/supabase';

export type NotificationSettings = {
  followed_artist: boolean;
  favorite_city: boolean;
  favorite_venue: boolean;
  wishlist_change: boolean;
  /** V1.5 : rappels J-7, J-1 et « Tu y étais ? » des concerts « J'y vais ». */
  reminder: boolean;
};

export type NotificationSettingKey = keyof NotificationSettings;

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  followed_artist: true,
  favorite_city: true,
  favorite_venue: true,
  wishlist_change: true,
  reminder: true,
};

export async function fetchNotificationSettings(): Promise<NotificationSettings> {
  const { data, error } = await supabase
    .from('user_notification_settings')
    .select('followed_artist, favorite_city, favorite_venue, wishlist_change, reminder')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? DEFAULT_NOTIFICATION_SETTINGS;
}

/** Crée la ligne au premier changement (les autres types restent activés), sinon la modifie. */
export async function updateNotificationSetting(
  key: NotificationSettingKey,
  value: boolean,
): Promise<void> {
  const patch: Partial<NotificationSettings> = { [key]: value };
  const { error } = await supabase
    .from('user_notification_settings')
    .upsert(patch, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}
