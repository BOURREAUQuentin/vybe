import { useRouter } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { SecondaryButton } from '@/components/SecondaryButton';
import { PastConcertError } from '@/features/history/addConcert';
import { useCanEditMyConcert, useDeleteMyConcert } from '@/features/history/useAddConcert';
import { haptics } from '@/lib/haptics';
import { colors, fonts, fontSizes, spacing } from '@/theme/tokens';

// Fiche d'un concert ajouté par un membre (V1.5) : mention anonyme, et pour son auteur seulement —
// tant que personne d'autre ne l'a dans son historique — « Corriger » et « Supprimer ».
export function MyConcertActions({ eventId, title }: { eventId: string; title: string }) {
  const router = useRouter();
  const { data: canEdit } = useCanEditMyConcert(eventId, true);
  const remove = useDeleteMyConcert();

  const confirmDelete = () => {
    Alert.alert('Supprimer ce concert ?', `${title} sera retiré de ton historique et de Vybe.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          remove.mutate(eventId, {
            onSuccess: () => {
              haptics.tap();
              router.back();
            },
            onError: (error) =>
              Alert.alert(
                'Concert non supprimé',
                error instanceof PastConcertError ? error.message : 'Vérifie ta connexion internet et réessaie.',
              ),
          }),
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.note}>Concert ajouté par un membre de Vybe.</Text>
      {canEdit ? (
        <View style={styles.actions}>
          <View style={styles.action}>
            <SecondaryButton
              label="Corriger"
              accessibilityHint="Modifier l’artiste, la date ou le lieu de ce concert"
              onPress={() => router.push({ pathname: '/add-concert', params: { edit: eventId } })}
            />
          </View>
          <View style={styles.action}>
            <SecondaryButton label="Supprimer" tone="danger" loading={remove.isPending} onPress={confirmDelete} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  note: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
  },
});
