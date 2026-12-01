import type { SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Glass } from '@/components/Glass';
import { IconButton } from '@/components/IconButton';
import { colors, fonts, fontSizes, glass, motion, spacing, touch } from '@/theme/tokens';

type GlassHeaderAction = {
  icon: SymbolViewProps['name'];
  accessibilityLabel: string;
  onPress: () => void;
};

type GlassHeaderProps = {
  title: string;
  /** Défilement de l'écran (Reanimated). */
  scrollY: SharedValue<number>;
  /** Marge du haut (zone sûre). */
  top: number;
  /** Bouton à droite (V1.5 : loupe de recherche dans Découvrir), touchable une fois la barre visible. */
  action?: GlassHeaderAction;
};

// Barre en verre qui apparaît en haut de l'écran une fois le grand visuel dépassé, puis reste fixe.
// Sans action, elle est purement décorative ; avec une action, seul ce bouton capte le toucher, et
// seulement quand la barre est visible (sinon le toucher traverse jusqu'au grand visuel).
export function GlassHeader({ title, scrollY, top, action }: GlassHeaderProps) {
  const [isVisible, setIsVisible] = useState(false);
  const fadeEnd = motion.headerFadeStart + motion.headerFadeLength;

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [motion.headerFadeStart, fadeEnd], [0, 1], Extrapolation.CLAMP),
  }));

  // Visible = à moitié apparue au moins : le bouton devient touchable et lisible par VoiceOver.
  useAnimatedReaction(
    () => scrollY.get() > motion.headerFadeStart + motion.headerFadeLength / 2,
    (visible, previous) => {
      if (visible !== previous) scheduleOnRN(setIsVisible, visible);
    },
  );

  return (
    <Animated.View
      pointerEvents={action && isVisible ? 'box-none' : 'none'}
      style={[styles.header, style]}
      accessibilityElementsHidden={!isVisible}
      importantForAccessibility={isVisible ? 'auto' : 'no-hide-descendants'}>
      <Glass style={[styles.bar, { paddingTop: top }]}>
        <View style={styles.row}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {action ? (
            <View style={styles.action}>
              <IconButton icon={action.icon} accessibilityLabel={action.accessibilityLabel} onPress={action.onPress} />
            </View>
          ) : null}
        </View>
      </Glass>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  bar: {
    borderWidth: 0,
    borderBottomWidth: glass.borderWidth,
    paddingBottom: spacing.xxs,
  },
  row: {
    minHeight: touch.minSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  action: {
    position: 'absolute',
    right: spacing.xs,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
});
