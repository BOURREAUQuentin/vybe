import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/EmptyState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SignInPrompt } from '@/components/SignInPrompt';
import { useAuth } from '@/features/auth/AuthContext';
import { colors } from '@/theme/tokens';

// Onglet « Historique » (V1.5) : concerts où l'utilisateur est allé (« J'y étais »).
// Étape 2 : l'onglet et ses états ; la liste arrive à l'étape 5, l'ajout d'un concert passé à l'étape 6.
export default function HistoryScreen() {
  const { userId, isRestoring } = useAuth();

  let body;
  if (isRestoring) {
    body = (
      <View style={styles.center} accessibilityLabel="Chargement">
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  } else if (!userId) {
    body = (
      <SignInPrompt
        icon={{ ios: 'clock.arrow.circlepath', android: 'history' }}
        title="Ton carnet de concerts"
        message="Connecte-toi pour garder la trace des concerts où tu es allé, même les plus anciens."
      />
    );
  } else {
    body = (
      <EmptyState
        title="Ton historique est vide"
        message="Après un concert, confirme « J’y étais » : il rejoindra ton historique. Tu pourras aussi y ajouter tes concerts passés."
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="Historique" />
      {body}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
