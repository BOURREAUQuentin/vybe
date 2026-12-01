import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { Glass } from '@/components/Glass';
import { PressableScale } from '@/components/PressableScale';
import { colors, fonts, fontSizes, iconSizes, radius, spacing, touch } from '@/theme/tokens';

type SearchLauncherProps = {
  onPress: () => void;
  /** Posé sur une photo (grand visuel de Découvrir) : en verre, lisible sur toute image. */
  onPhoto?: boolean;
};

const PLACEHOLDER = 'Artiste, concert, ville…';

// Bouton de recherche de Découvrir (V1.5, l'onglet Recherche ayant disparu) : même forme que le
// champ de recherche, mais un toucher ouvre la page de recherche (clavier déjà ouvert).
export function SearchLauncher({ onPress, onPhoto = false }: SearchLauncherProps) {
  const content = (
    <>
      <SymbolView name={{ ios: 'magnifyingglass', android: 'search' }} size={iconSizes.md} tintColor={colors.text} />
      <Text style={styles.label} numberOfLines={1}>
        {PLACEHOLDER}
      </Text>
    </>
  );

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="search"
      accessibilityLabel="Rechercher un artiste, un concert ou une ville"
      style={styles.pressable}>
      {onPhoto ? (
        <Glass dim style={[styles.pill, styles.glass]}>
          {content}
        </Glass>
      ) : (
        <View style={[styles.pill, styles.plain]}>{content}</View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
  },
  pill: {
    minHeight: touch.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  glass: {
    borderRadius: radius.pill,
  },
  plain: {
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
  },
  label: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: fontSizes.md,
    color: colors.textSecondary,
  },
});
