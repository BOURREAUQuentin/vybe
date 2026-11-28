import { StyleSheet, Switch, Text, View } from 'react-native';

import { colors, fonts, fontSizes, lineHeights, spacing, touch } from '@/theme/tokens';

type SwitchRowProps = {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
};

// Ligne de réglage avec un interrupteur (ex. Profil › Notifications).
// Pas de lime : l'accent reste réservé à l'action principale de l'écran.
export function SwitchRow({ label, description, value, onValueChange, disabled = false }: SwitchRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={label}
        accessibilityHint={description}
        trackColor={{ false: colors.surfaceRaised, true: colors.textSecondary }}
        thumbColor={colors.text}
        ios_backgroundColor={colors.surfaceRaised}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touch.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    lineHeight: fontSizes.sm * lineHeights.normal,
    color: colors.textSecondary,
  },
});
