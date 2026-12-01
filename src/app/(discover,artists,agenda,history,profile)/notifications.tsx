import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DetailSection } from '@/components/DetailSection';
import { DetailSkeleton } from '@/components/DetailSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SecondaryButton } from '@/components/SecondaryButton';
import { SignInPrompt } from '@/components/SignInPrompt';
import { SwitchRow } from '@/components/SwitchRow';
import { useAuth } from '@/features/auth/AuthContext';
import type { NotificationSettingKey } from '@/features/notifications/api';
import { useNotifications, type NotificationStatus } from '@/features/notifications/NotificationsContext';
import {
  useNotificationSettings,
  useUpdateNotificationSetting,
} from '@/features/notifications/useNotificationSettings';
import { useTabBarSpace } from '@/lib/useTabBarSpace';
import { colors, fonts, fontSizes, lineHeights, spacing } from '@/theme/tokens';

const SETTINGS: { key: NotificationSettingKey; label: string; description: string }[] = [
  {
    key: 'followed_artist',
    label: 'Mes artistes',
    description: 'Un artiste que tu suis annonce un concert.',
  },
  {
    key: 'favorite_city',
    label: 'Mes villes',
    description: 'De nouveaux concerts arrivent dans tes villes.',
  },
  {
    key: 'favorite_venue',
    label: 'Mes salles',
    description: 'Une de tes salles annonce un concert.',
  },
  {
    key: 'wishlist_change',
    label: 'Mon agenda',
    description: 'Un concert où tu vas ou qui te fait envie : billetterie ouverte, report, annulation, nouvelle date.',
  },
  {
    key: 'reminder',
    label: 'Rappels',
    description: 'Une semaine avant et la veille de tes concerts « J’y vais », puis « Tu y étais ? » le lendemain.',
  },
];

// Profil › Notifications (V1.4) : activation sur ce téléphone et un interrupteur par type.
export default function NotificationsScreen() {
  const { userId } = useAuth();
  const bottomSpace = useTabBarSpace();

  if (!userId) {
    return (
      <View style={styles.container}>
        <SignInPrompt
          icon={{ ios: 'bell', android: 'notifications' }}
          title="Tes notifications"
          message="Connecte-toi pour être prévenu des concerts de tes artistes, de tes villes et de tes salles."
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}>
      <DeviceSection />
      <SettingsSection />
      <Text style={styles.footnote}>
        Un récapitulatif par jour au plus, vers 10 h, avec une seule notification par type. Tu
        peux tout changer à tout moment.
      </Text>
    </ScrollView>
  );
}

const STATUS_TEXT: Record<Exclude<NotificationStatus, 'loading' | 'unavailable'>, string> = {
  on: 'Activées sur ce téléphone.',
  off: 'Désactivées sur ce téléphone. Active-les pour ne rater aucune date.',
  blocked:
    'Bloquées dans les réglages du téléphone. Autorise les notifications de Vybe pour les recevoir.',
};

// Activation sur ce téléphone.
function DeviceSection() {
  const { status, availability, enable, disable } = useNotifications();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError('L’opération a échoué. Vérifie ta connexion et réessaie.');
    } finally {
      setIsBusy(false);
    }
  };

  let content;
  if (status === 'loading') {
    content = <ActivityIndicator color={colors.textSecondary} accessibilityLabel="Chargement" />;
  } else if (status === 'unavailable') {
    content = (
      <Text style={styles.text}>
        {Platform.OS === 'ios'
          ? 'Les notifications arrivent bientôt sur iPhone. Tu peux déjà choisir ce que tu recevras.'
          : availability === 'expo-go'
            ? 'Les notifications ne fonctionnent pas dans Expo Go : ouvre l’app de développement Vybe.'
            : 'Les notifications ne sont pas disponibles sur cet appareil.'}
      </Text>
    );
  } else {
    content = (
      <>
        <Text style={styles.text} accessibilityLiveRegion="polite">
          {STATUS_TEXT[status]}
        </Text>
        {status === 'off' ? (
          <PrimaryButton
            label="Activer les notifications"
            loading={isBusy}
            onPress={() => void run(enable)}
          />
        ) : status === 'blocked' ? (
          <SecondaryButton
            label="Ouvrir les réglages du téléphone"
            onPress={() => void Linking.openSettings()}
          />
        ) : (
          <SecondaryButton
            label="Désactiver sur ce téléphone"
            loading={isBusy}
            onPress={() => void run(disable)}
          />
        )}
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </>
    );
  }

  return (
    <DetailSection title="Sur ce téléphone">
      <View style={styles.device}>{content}</View>
    </DetailSection>
  );
}

// Types de notifications (enregistrés sur le compte : valables sur tous ses téléphones).
function SettingsSection() {
  const { data, error, refetch } = useNotificationSettings();
  const update = useUpdateNotificationSetting();

  if (!data) {
    return error ? (
      <ErrorState title="Impossible de charger tes réglages" onRetry={() => void refetch()} />
    ) : (
      <DetailSkeleton />
    );
  }

  return (
    <DetailSection title="Me prévenir pour">
      {SETTINGS.map((setting) => (
        <SwitchRow
          key={setting.key}
          label={setting.label}
          description={setting.description}
          value={data[setting.key]}
          onValueChange={(value) => update.mutate({ setting: setting.key, value })}
        />
      ))}
      {update.isError ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          Impossible d’enregistrer ce réglage. Vérifie ta connexion et réessaie.
        </Text>
      ) : null}
    </DetailSection>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: spacing.lg,
    padding: spacing.md,
  },
  device: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  text: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    lineHeight: fontSizes.md * lineHeights.normal,
    color: colors.text,
  },
  footnote: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    lineHeight: fontSizes.sm * lineHeights.normal,
    color: colors.textSecondary,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.alert,
  },
});
