// Notifications push (V1.4) : autorisation du téléphone, choix de l'utilisateur et jeton Expo.
//
// Consentement : rien n'est enregistré tant que l'utilisateur n'a pas touché « Activer » dans l'app
// (choix gardé sur le téléphone, par compte) ET accepté la fenêtre du système. Sur Android 12 et
// avant, le système autorise d'office : le choix dans l'app reste donc indispensable.
// Le jeton n'est envoyé qu'à Supabase (register_push_token) ; seul le serveur envoie les notifications.

import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

/** Canal Android des notifications de concerts (réglable par l'utilisateur dans Android). */
export const ANDROID_CHANNEL_ID = 'concerts';

/**
 * - available : l'app peut recevoir des notifications push ;
 * - expo-go : Expo Go ne reçoit plus les notifications push (SDK 53 et suivants) ;
 * - unsupported : simulateur iPhone, web.
 */
export type PushAvailability = 'available' | 'expo-go' | 'unsupported';

export function pushAvailability(): PushAvailability {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return 'expo-go';
  // L'émulateur Android (avec les services Google) reçoit les notifications ; le simulateur iPhone non.
  if (Platform.OS === 'android') return 'available';
  if (Platform.OS === 'ios' && Device.isDevice) return 'available';
  return 'unsupported';
}

/**
 * Autorisation du système :
 * - granted : accordée ;
 * - undetermined : jamais demandée, ou refusée mais redemandable ;
 * - blocked : refusée, ne peut plus être demandée (seulement dans les réglages du téléphone).
 */
export type SystemPermission = 'granted' | 'undetermined' | 'blocked';

function toSystemPermission(result: Notifications.NotificationPermissionsStatus): SystemPermission {
  if (result.granted || result.ios?.status === IosAuthorizationStatus.PROVISIONAL) {
    return 'granted';
  }
  return result.canAskAgain ? 'undetermined' : 'blocked';
}

export async function readSystemPermission(): Promise<SystemPermission> {
  return toSystemPermission(await Notifications.getPermissionsAsync());
}

/** Affiche la fenêtre du système (si elle peut encore l'être). */
export async function requestSystemPermission(): Promise<SystemPermission> {
  // Android 13 et suivants : la fenêtre n'apparaît qu'une fois un canal créé.
  await ensureAndroidChannel();
  return toSystemPermission(await Notifications.requestPermissionsAsync());
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Concerts',
    description:
      'Nouveaux concerts de tes artistes, de tes villes et de tes salles, et changements sur tes envies.',
    importance: AndroidImportance.DEFAULT,
  });
}

// Notification reçue pendant que l'app est ouverte : affichée quand même, sans son.
export function configureForegroundNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

// ---------------------------------------------------------------------------
// Choix de l'utilisateur (sur ce téléphone, par compte)
// ---------------------------------------------------------------------------

/** on : activées dans l'app ; off : « Plus tard » ou désactivées ; null : jamais proposé. */
export type UserChoice = 'on' | 'off' | null;

const choiceKey = (userId: string) => `vybe.notifications.choice.${userId}`;
const TOKEN_KEY = 'vybe.notifications.token';

export function readUserChoice(userId: string): UserChoice {
  try {
    const value = Storage.getItemSync(choiceKey(userId));
    return value === 'on' || value === 'off' ? value : null;
  } catch {
    return null;
  }
}

export function saveUserChoice(userId: string, choice: 'on' | 'off'): void {
  try {
    Storage.setItemSync(choiceKey(userId), choice);
  } catch {
    // Stockage indisponible : la proposition pourra revenir, sans gravité.
  }
}

/** Efface ce que le téléphone garde des notifications (ex. après la suppression du compte). */
export function clearNotificationData(userId: string): void {
  try {
    Storage.removeItemSync(choiceKey(userId));
    Storage.removeItemSync(TOKEN_KEY);
  } catch {
    // Stockage indisponible : sans conséquence.
  }
}

// ---------------------------------------------------------------------------
// Jeton du téléphone
// ---------------------------------------------------------------------------

function easProjectId(): string | null {
  return Constants.easConfig?.projectId ?? null;
}

/** Obtient le jeton Expo du téléphone et le rattache au compte connecté. */
export async function registerThisDevice(): Promise<void> {
  const projectId = easProjectId();
  if (!projectId) throw new Error('Identifiant du projet Expo absent (app.json, extra.eas.projectId).');

  await ensureAndroidChannel();
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc('register_push_token', {
    p_token: token,
    p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
  });
  if (error) throw new Error(error.message);

  try {
    Storage.setItemSync(TOKEN_KEY, token);
  } catch {
    // Sans le jeton gardé, la déconnexion ne pourra pas le retirer : le serveur le nettoiera.
  }
}

/** Retire le jeton de ce téléphone du compte connecté (déconnexion, désactivation). */
export async function unregisterThisDevice(): Promise<void> {
  let token: string | null = null;
  try {
    token = Storage.getItemSync(TOKEN_KEY);
  } catch {
    return;
  }
  if (!token) return;

  const { error } = await supabase.from('user_push_tokens').delete().eq('token', token);
  if (error) throw new Error(error.message);
  try {
    Storage.removeItemSync(TOKEN_KEY);
  } catch {
    // Sans conséquence : le jeton n'est plus en base.
  }
}
