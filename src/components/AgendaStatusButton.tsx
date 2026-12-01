import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FilterSheet } from '@/components/FilterSheet';
import { OptionRow } from '@/components/OptionRow';
import { SecondaryButton } from '@/components/SecondaryButton';
import type { AgendaStatus } from '@/features/agenda/api';
import { useAgendaMarks, useSetGoing, useToggleWishlist } from '@/features/agenda/useAgenda';
import { useAuth } from '@/features/auth/AuthContext';
import { haptics } from '@/lib/haptics';
import { colors, fonts, fontSizes, spacing } from '@/theme/tokens';

/** Durée d'affichage de la confirmation sous le bouton. */
const CONFIRMATION_MS = 2500;

const BUTTON_LABEL: Record<AgendaStatus, string> = {
  wishlist: '♥ Envie ▾',
  going: '✓ J’y vais ▾',
};

const CONFIRMATION: Record<AgendaStatus | 'removed', string> = {
  wishlist: 'Ajouté à tes envies',
  going: 'J’y vais : dans ton agenda',
  removed: 'Retiré de ton agenda',
};

// Statut d'un concert à venir dans l'agenda (V1.5, étape 8, option C) : un seul bouton sous la
// Billetterie, qui affiche le statut en toutes lettres et ouvre le panneau « Mon agenda » (Envie,
// J'y vais, Retirer). Une courte confirmation s'affiche après chaque choix. Bouton secondaire :
// la Billetterie reste la seule action lime. Sans compte : ouvre la connexion.
export function AgendaStatusButton({ eventId, title }: { eventId: string; title: string }) {
  const router = useRouter();
  const { userId } = useAuth();
  const markOf = useAgendaMarks();
  const toggle = useToggleWishlist();
  const setGoing = useSetGoing();
  const [isOpen, setIsOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const status = markOf(eventId);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const confirm = (key: AgendaStatus | 'removed') => {
    setFailed(false);
    setConfirmation(CONFIRMATION[key]);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setConfirmation(null), CONFIRMATION_MS);
  };
  const onError = () => {
    setConfirmation(null);
    setFailed(true);
  };

  const choose = (next: AgendaStatus | null) => {
    setIsOpen(false);
    if (next === status) return;
    if (next === null) {
      haptics.tap();
      toggle.mutate({ eventId, add: false }, { onError });
      confirm('removed');
    } else if (next === 'going') {
      haptics.success();
      setGoing.mutate({ eventId, going: true }, { onError });
      confirm('going');
    } else if (status === 'going') {
      haptics.tap();
      setGoing.mutate({ eventId, going: false }, { onError });
      confirm('wishlist');
    } else {
      haptics.success();
      toggle.mutate({ eventId, add: true }, { onError });
      confirm('wishlist');
    }
  };

  const onPress = () => {
    if (!userId) {
      router.push('/sign-in');
      return;
    }
    setIsOpen(true);
  };

  return (
    <View style={styles.container}>
      <SecondaryButton
        label={status ? BUTTON_LABEL[status] : 'Ajouter à mon agenda'}
        accessibilityHint={
          userId ? 'Choisis : envie, j’y vais, ou retirer de ton agenda' : 'Connecte-toi pour ajouter ce concert à ton agenda'
        }
        onPress={onPress}
      />
      {confirmation ? (
        <Text style={styles.confirmation} accessibilityLiveRegion="polite">
          {confirmation}
        </Text>
      ) : null}
      {failed ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          Impossible d’enregistrer ton choix. Vérifie ta connexion et réessaie.
        </Text>
      ) : null}

      <FilterSheet
        title="Mon agenda"
        isPresented={isOpen}
        onDismiss={() => setIsOpen(false)}
        footer={
          status ? (
            <SecondaryButton
              label="Retirer de mon agenda"
              tone="danger"
              accessibilityHint={`Retire ${title} de ton agenda`}
              onPress={() => choose(null)}
            />
          ) : undefined
        }>
        <OptionRow label="♥ Envie" selected={status === 'wishlist'} onPress={() => choose('wishlist')} />
        <OptionRow label="✓ J’y vais" selected={status === 'going'} onPress={() => choose('going')} />
      </FilterSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  confirmation: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.text,
    textAlign: 'center',
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.alert,
  },
});
