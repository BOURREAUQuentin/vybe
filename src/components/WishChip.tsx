import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, fontSizes, radius, spacing } from '@/theme/tokens';

const LABELS = {
  wishlist: '♥ Envie',
  going: '✓ J’y vais',
  attended: '✓ J’y étais',
} as const;

// Pastille blanche de ton statut (billets, fiche) : « ♥ Envie », « ✓ J'y vais » ou « ✓ J'y étais » (V1.5).
export function WishChip({ kind = 'wishlist' }: { kind?: keyof typeof LABELS }) {
  return (
    <View style={styles.chip}>
      <Text style={styles.text}>{LABELS[kind]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs / 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.text,
    backgroundColor: colors.text,
  },
  text: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.chip,
    color: colors.background,
  },
});
