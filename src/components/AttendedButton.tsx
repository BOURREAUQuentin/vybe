import { useRouter } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { SecondaryButton } from '@/components/SecondaryButton';
import { useMyEventStatuses } from '@/features/agenda/useAgenda';
import { useAuth } from '@/features/auth/AuthContext';
import { useSetAttended } from '@/features/history/useHistory';
import { haptics } from '@/lib/haptics';
import { colors, fonts, fontSizes, spacing } from '@/theme/tokens';

// Bouton « J'y étais » de la fiche d'un concert passé (V1.5) : ajoute le concert à l'historique
// d'un toucher (qu'il soit dans l'agenda ou non). « ✓ J'y étais » : un toucher propose de le
// retirer de l'historique, après confirmation (c'est un souvenir). Sans compte : ouvre la connexion.
export function AttendedButton({ eventId, title }: { eventId: string; title: string }) {
  const router = useRouter();
  const { userId } = useAuth();
  const { data: statuses } = useMyEventStatuses();
  const setAttended = useSetAttended();
  const attended = statuses?.[eventId] === 'attended';

  const onPress = () => {
    if (!userId) {
      router.push('/sign-in');
      return;
    }
    if (!attended) {
      haptics.success();
      setAttended.mutate({ eventId, attended: true });
      return;
    }
    Alert.alert('Retirer de ton historique ?', `${title} ne fera plus partie des concerts où tu es allé.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: () => {
          haptics.tap();
          setAttended.mutate({ eventId, attended: false });
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <SecondaryButton
        label={attended ? '✓ J’y étais' : 'J’y étais'}
        accessibilityHint={
          !userId
            ? 'Connecte-toi pour garder ce concert dans ton historique'
            : attended
              ? 'Retirer ce concert de ton historique'
              : 'Ajouter ce concert à ton historique'
        }
        disabled={setAttended.isPending}
        onPress={onPress}
      />
      {setAttended.isError ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          Impossible d’enregistrer ton choix. Vérifie ta connexion et réessaie.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.alert,
  },
});
