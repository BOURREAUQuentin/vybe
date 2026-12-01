import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, fontSizes, opacity, radius, spacing, touch } from '@/theme/tokens';

type AttendedPromptProps = {
  /** Nom du concert, pour les lecteurs d'écran. */
  title: string;
  onYes: () => void;
  onNo: () => void;
};

// « Tu y étais ? » sous un concert passé de l'agenda (V1.5) : Oui → historique ; Non → retiré.
// Volontairement simple : la présentation Envie / J'y vais / J'y étais sera revue en fin de V1.5.
export function AttendedPrompt({ title, onYes, onNo }: AttendedPromptProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.question}>Tu y étais ?</Text>
      <View style={styles.actions}>
        <Pressable
          onPress={onYes}
          accessibilityRole="button"
          accessibilityLabel={`Oui, j’étais à ${title}`}
          accessibilityHint="Ajoute ce concert à ton historique"
          style={({ pressed }) => [styles.answer, styles.yes, pressed && styles.pressed]}>
          <Text style={[styles.label, styles.yesLabel]}>Oui</Text>
        </Pressable>
        <Pressable
          onPress={onNo}
          accessibilityRole="button"
          accessibilityLabel={`Non, je n’étais pas à ${title}`}
          accessibilityHint="Retire ce concert de ton agenda"
          style={({ pressed }) => [styles.answer, pressed && styles.pressed]}>
          <Text style={styles.label}>Non</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  question: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  answer: {
    minWidth: touch.minSize + spacing.md,
    minHeight: touch.minSize,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
  },
  yes: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  pressed: {
    opacity: opacity.pressed,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  yesLabel: {
    color: colors.background,
  },
});
