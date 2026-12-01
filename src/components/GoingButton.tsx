import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { SecondaryButton } from '@/components/SecondaryButton';
import { useAgendaMarks, useSetGoing } from '@/features/agenda/useAgenda';
import { useAuth } from '@/features/auth/AuthContext';
import { haptics } from '@/lib/haptics';
import { colors, fonts, fontSizes, spacing } from '@/theme/tokens';

// Bouton « J'y vais » de la fiche d'un concert à venir (V1.5). Bouton secondaire : la Billetterie
// reste la seule action lime. « ✓ J'y vais » : un toucher ramène le concert en simple envie.
// Sans compte : ouvre la connexion.
export function GoingButton({ eventId }: { eventId: string }) {
  const router = useRouter();
  const { userId } = useAuth();
  const markOf = useAgendaMarks();
  const setGoing = useSetGoing();
  const isGoing = markOf(eventId) === 'going';

  const onPress = () => {
    if (!userId) {
      router.push('/sign-in');
      return;
    }
    if (isGoing) haptics.tap();
    else haptics.success();
    setGoing.mutate({ eventId, going: !isGoing });
  };

  return (
    <View style={styles.container}>
      <SecondaryButton
        label={isGoing ? '✓ J’y vais' : 'J’y vais'}
        accessibilityHint={
          !userId
            ? 'Connecte-toi pour ajouter ce concert à ton agenda'
            : isGoing
              ? 'Garde ce concert en simple envie'
              : 'Ajoute ce concert à ton agenda : tu y vas'
        }
        disabled={setGoing.isPending}
        onPress={onPress}
      />
      {setGoing.isError ? (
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
