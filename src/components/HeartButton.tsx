import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { haptics } from '@/lib/haptics';
import { colors, iconSizes, opacity, radius, sizes, touch } from '@/theme/tokens';

type HeartButtonProps = {
  /** Libellé lu par VoiceOver, ex. « Retirer Josman de mes envies ». */
  accessibilityLabel: string;
  onPress: () => void;
  /** Icône (par défaut le cœur plein) ; ex. coche pour retirer de l'historique (V1.5). */
  icon?: SymbolViewProps['name'];
};

// Cœur plein (rond blanc) posé dans un billet de l'onglet Envies : toucher = retirer l'envie,
// comme on l'a ajoutée. Zone tactile de 44 pt même si le rond est plus petit.
export function HeartButton({
  accessibilityLabel,
  onPress,
  icon = { ios: 'heart.fill', android: 'heart_check' },
}: HeartButtonProps) {
  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={(touch.minSize - sizes.wishBadge) / 2 + 1}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <SymbolView name={icon} size={iconSizes.sm} tintColor={colors.background} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: sizes.wishBadge,
    height: sizes.wishBadge,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.text,
  },
  pressed: {
    opacity: opacity.pressed,
  },
});
