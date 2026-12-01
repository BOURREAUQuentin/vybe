import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { TextField } from '@/components/TextField';
import { colors, fonts, fontSizes, iconSizes, opacity, radius, spacing, touch } from '@/theme/tokens';

export type PickerRow = {
  key: string;
  label: string;
  onPress: () => void;
  /** Coché (choix en cours). */
  selected?: boolean;
  /** « Ajouter « … » » : ligne distincte, avec un « + ». */
  isAdd?: boolean;
};

type PickerListProps = {
  question: string;
  /** Ligne sous la question (ex. « Changer de ville »). */
  header?: ReactNode;
  label: string;
  placeholder: string;
  text: string;
  onChangeText: (text: string) => void;
  autoFocus?: boolean;
  /** Lignes à afficher (résultats, puis éventuellement « Ajouter »). */
  rows: PickerRow[];
  /** Recherche en cours (petit indicateur à côté du titre des résultats). */
  loading?: boolean;
  /** Texte quand il n'y a encore rien à montrer (ex. « Tape au moins deux lettres. »). */
  emptyHint: string;
  /** Titre de la carte de résultats. */
  resultsTitle?: string;
};

// Choix dans une liste avec recherche (ajout d'un concert passé, V1.5) : question et champ fixes en
// haut ; résultats dans une carte séparée qui défile seule sous le champ (le clavier se ferme au
// défilement). « Ajouter « … » » est une ligne à part, marquée d'un « + ».
export function PickerList({
  question,
  header,
  label,
  placeholder,
  text,
  onChangeText,
  autoFocus = false,
  rows,
  loading = false,
  emptyHint,
  resultsTitle = 'Résultats',
}: PickerListProps) {
  return (
    <View style={styles.container}>
      <View style={styles.top}>
        <Text style={styles.question}>{question}</Text>
        {header}
        <TextField
          label={label}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoCapitalize="words"
          autoCorrect={false}
          value={text}
          onChangeText={onChangeText}
        />
      </View>

      {rows.length === 0 ? (
        <Text style={styles.hint}>{loading ? 'Recherche…' : emptyHint}</Text>
      ) : (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{resultsTitle}</Text>
            {loading ? <ActivityIndicator size="small" color={colors.textSecondary} /> : null}
          </View>
          <FlatList
            data={rows}
            keyExtractor={(row) => row.key}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            ItemSeparatorComponent={Separator}
            renderItem={({ item }) => <Row row={item} />}
          />
        </View>
      )}
    </View>
  );
}

function Row({ row }: { row: PickerRow }) {
  return (
    <Pressable
      onPress={row.onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: row.selected ?? false }}
      style={({ pressed }) => [styles.row, row.isAdd && styles.addRow, pressed && styles.pressed]}>
      {row.isAdd ? (
        <SymbolView name={{ ios: 'plus.circle', android: 'add_circle' }} size={iconSizes.md} tintColor={colors.text} />
      ) : null}
      <Text style={[styles.label, (row.selected || row.isAdd) && styles.labelStrong]} numberOfLines={2}>
        {row.label}
      </Text>
      {row.selected ? (
        <SymbolView name={{ ios: 'checkmark', android: 'check' }} size={iconSizes.md} tintColor={colors.text} />
      ) : null}
    </Pressable>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.md,
  },
  top: {
    gap: spacing.sm,
  },
  question: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xl,
    color: colors.text,
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
  card: {
    flexShrink: 1,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  cardTitle: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  row: {
    minHeight: touch.minSize + spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  addRow: {
    backgroundColor: colors.surfaceRaised,
  },
  pressed: {
    opacity: opacity.pressed,
  },
  label: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  labelStrong: {
    fontFamily: fonts.semibold,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.md,
    backgroundColor: colors.border,
  },
});
