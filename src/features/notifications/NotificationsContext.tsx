import type { NotificationResponse } from 'expo-notifications';
import { useRouter } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { FilterSheet } from '@/components/FilterSheet';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SecondaryButton } from '@/components/SecondaryButton';
import { useAuth } from '@/features/auth/AuthContext';
import { colors, fonts, fontSizes, lineHeights, spacing } from '@/theme/tokens';

import {
  configureForegroundNotifications,
  loadNotifications,
  pushAvailability,
  readSystemPermission,
  readUserChoice,
  registerThisDevice,
  requestSystemPermission,
  saveUserChoice,
  unregisterThisDevice,
  type PushAvailability,
  type SystemPermission,
  type UserChoice,
} from './push';
import { hrefFromNotificationUrl } from './notificationLinks';
import { onNotificationSuggestion } from './suggestion';

/**
 * État des notifications sur ce téléphone, pour le compte connecté :
 * - loading : autorisation du système en cours de lecture ;
 * - unavailable : Expo Go ou appareil sans notifications push ;
 * - on : activées (choix dans l'app + autorisation du système) ;
 * - off : pas encore activées, ou désactivées dans l'app ;
 * - blocked : refusées dans les réglages du téléphone.
 */
export type NotificationStatus = 'loading' | 'unavailable' | 'on' | 'off' | 'blocked';

type NotificationsContextValue = {
  status: NotificationStatus;
  availability: PushAvailability;
  /** Active les notifications (fenêtre du système si besoin) ; renvoie le nouvel état. */
  enable: () => Promise<NotificationStatus>;
  /** Désactive sur ce téléphone : le jeton est retiré du compte. */
  disable: () => Promise<void>;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

const availability = pushAvailability;
if (availability === 'available') {
  configureForegroundNotifications().catch((error: unknown) =>
    console.warn('Notifications : affichage app ouverte non configuré', error),
  );
}

// Notifications déjà ouvertes (un même toucher ne rouvre pas la page, ex. au redémarrage).
const openedNotifications = new Set<string>();

/** Délai avant la proposition : laisse voir l'effet du geste (cœur, « Suivi »). */
const SUGGESTION_DELAY_MS = 600;

function statusOf(
  permission: SystemPermission | null,
  choice: UserChoice,
  choiceLoaded: boolean,
): NotificationStatus {
  if (availability !== 'available') return 'unavailable';
  if (permission === null || !choiceLoaded) return 'loading';
  if (permission === 'blocked') return 'blocked';
  return permission === 'granted' && choice === 'on' ? 'on' : 'off';
}

// Notifications (V1.4) : suit l'autorisation du système et le choix du compte, garde le jeton
// du téléphone à jour en base, et propose d'activer les notifications au bon moment.
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const router = useRouter();
  const [permission, setPermission] = useState<SystemPermission | null>(null);
  const [isSuggesting, setIsSuggesting] = useState(false);

  // Choix du compte connecté, relu quand le compte change.
  // Choix du compte connecté, relu (en asynchrone) quand le compte change.
  const [choiceState, setChoiceState] = useState<{ userId: string; choice: UserChoice } | null>(null);
  const choiceLoaded = userId === null || choiceState?.userId === userId;
  const choice = userId !== null && choiceState?.userId === userId ? choiceState.choice : null;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void readUserChoice(userId).then((value) => {
      if (active) setChoiceState({ userId, choice: value });
    });
    return () => {
      active = false;
    };
  }, [userId]);
  const setChoice = (next: 'on' | 'off') => {
    if (!userId) return;
    setChoiceState({ userId, choice: next });
    void saveUserChoice(userId, next);
  };

  // Autorisation du système : lue au démarrage et à chaque retour dans l'app
  // (elle a pu changer dans les réglages du téléphone).
  useEffect(() => {
    if (availability !== 'available') return;
    const refresh = () => {
      readSystemPermission()
        .then(setPermission)
        .catch(() => setPermission('undetermined'));
    };
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, []);

  const status = statusOf(permission, choice, choiceLoaded);

  // Jeton à jour en base : enregistré (il peut changer) quand tout est activé,
  // retiré si l'autorisation a été retirée dans les réglages du téléphone.
  useEffect(() => {
    if (!userId || !choiceLoaded || choice !== 'on' || permission === null) return;
    const task = permission === 'granted' ? registerThisDevice() : unregisterThisDevice();
    task.catch((error: unknown) => console.warn('Notifications : jeton non mis à jour', error));
  }, [userId, choiceLoaded, choice, permission]);

  // Toucher d'une notification : ouvre la page indiquée par le serveur (data.url), une seule fois.
  // Au démarrage, la notification qui a lancé l'app ; ensuite, chaque nouveau toucher.
  useEffect(() => {
    if (availability !== 'available') return;
    let cancelled = false;
    let subscription: { remove: () => void } | null = null;
    loadNotifications()
      .then(async (N) => {
        const open = (response: NotificationResponse | null) => {
          if (!response) return;
          const { identifier, content } = response.notification.request;
          if (openedNotifications.has(identifier)) return;
          openedNotifications.add(identifier);
          void N.clearLastNotificationResponseAsync();
          const href = hrefFromNotificationUrl(content.data?.url);
          if (href) router.navigate(href);
        };
        const last = await N.getLastNotificationResponseAsync();
        if (cancelled) return;
        open(last);
        subscription = N.addNotificationResponseReceivedListener(open);
      })
      .catch((error: unknown) => console.warn('Notifications : toucher non suivi', error));
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [router]);

  // Proposition au bon moment : une seule fois par compte, si l'autorisation peut être demandée.
  useEffect(
    () =>
      onNotificationSuggestion(() => {
        if (!userId || !choiceLoaded || choice !== null || permission === null || permission === 'blocked') return;
        if (availability !== 'available') return;
        setTimeout(() => setIsSuggesting(true), SUGGESTION_DELAY_MS);
      }),
    [userId, choiceLoaded, choice, permission],
  );

  const enable = async (): Promise<NotificationStatus> => {
    if (availability !== 'available') return 'unavailable';
    const next = await requestSystemPermission();
    setPermission(next);
    if (next !== 'granted') {
      setChoice('off');
      return statusOf(next, 'off', true);
    }
    setChoice('on');
    // L'effet ci-dessus enregistre aussi le jeton ; ici, pour signaler une erreur à l'écran.
    await registerThisDevice();
    return 'on';
  };

  const disable = async () => {
    setChoice('off');
    await unregisterThisDevice();
  };

  const dismissSuggestion = () => {
    setIsSuggesting(false);
    setChoice('off'); // « Plus tard » : plus proposé ; activable depuis Profil › Notifications.
  };

  const acceptSuggestion = () => {
    setIsSuggesting(false);
    enable().catch((error: unknown) => console.warn('Notifications : activation impossible', error));
  };

  const value: NotificationsContextValue = { status, availability, enable, disable };

  return (
    <NotificationsContext.Provider value={value}>
      {children}
      <FilterSheet
        title="Ne rate aucune date"
        isPresented={isSuggesting}
        onDismiss={dismissSuggestion}
        footer={
          <View style={styles.actions}>
            <PrimaryButton label="Activer les notifications" onPress={acceptSuggestion} />
            <SecondaryButton label="Plus tard" onPress={dismissSuggestion} />
          </View>
        }>
        <Text style={styles.text}>
          Vybe te prévient quand tes artistes annoncent un concert, quand un concert arrive dans tes
          villes ou tes salles, et quand la billetterie ouvre ou qu’un concert de ton agenda change.
        </Text>
        <Text style={styles.hint}>
          Un récapitulatif par jour au plus, vers 10 h. Tu choisis quoi recevoir dans Profil ›
          Notifications.
        </Text>
      </FilterSheet>
    </NotificationsContext.Provider>
  );
}

export function useNotifications(): NotificationsContextValue {
  const value = useContext(NotificationsContext);
  if (!value) {
    throw new Error('useNotifications doit être utilisé à l’intérieur de NotificationsProvider.');
  }
  return value;
}

const styles = StyleSheet.create({
  text: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    lineHeight: fontSizes.md * lineHeights.normal,
    color: colors.text,
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    lineHeight: fontSizes.sm * lineHeights.normal,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
});
