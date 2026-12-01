import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PickerList, type PickerRow } from '@/components/PickerList';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SecondaryButton } from '@/components/SecondaryButton';
import { SignInPrompt } from '@/components/SignInPrompt';
import { TextField } from '@/components/TextField';
import { Ticket } from '@/components/Ticket';
import { useAuth } from '@/features/auth/AuthContext';
import { describeEvent } from '@/features/events/eventView';
import { sortLineup } from '@/features/events/lineup';
import { useEvent } from '@/features/events/useEvent';
import {
  PastConcertError,
  formatDateInput,
  isoToDateInput,
  parseDateInput,
  type Choice,
} from '@/features/history/addConcert';
import {
  useHistoryArtistSearch,
  useHistoryCitySearch,
  useHistoryVenueSearch,
  usePastConcertMatches,
  useSavePastConcert,
} from '@/features/history/useAddConcert';
import { useSetAttended } from '@/features/history/useHistory';
import { haptics } from '@/lib/haptics';
import { isUuid } from '@/lib/ids';
import { getParisDate } from '@/lib/dates';
import { normalizeText } from '@/lib/text';
import { colors, fonts, fontSizes, opacity, radius, spacing } from '@/theme/tokens';

type Step = 'artist' | 'date' | 'matches' | 'place';
/** Salle : un choix, « Je ne sais plus », ou pas encore répondu. */
type VenueChoice = Choice | 'unknown' | null;

const MIN_QUERY_LENGTH = 2;

/** Vrai si le nom tapé correspond déjà à un résultat (pas besoin de proposer « Ajouter »). */
function hasExactMatch(results: Choice[] | undefined, text: string): boolean {
  const key = normalizeText(text).replace(/[^a-z0-9]/g, '');
  return results?.some((choice) => normalizeText(choice.name).replace(/[^a-z0-9]/g, '') === key) ?? false;
}

// Ajouter un concert passé à son historique (V1.5, étape 6), en trois questions et recherche
// d'abord : artiste, date (→ concerts déjà connus : un toucher suffit), puis ville et salle.
// Avec ?edit=<id> : correction d'un concert que j'ai saisi (personne d'autre ne l'a).
export default function AddConcertScreen() {
  const { userId } = useAuth();
  const params = useLocalSearchParams<{ edit?: string }>();
  const editId = typeof params.edit === 'string' && isUuid(params.edit) ? params.edit : null;
  const title = editId ? 'Corriger le concert' : 'Ajouter un concert';

  if (!userId) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title }} />
        <SignInPrompt
          icon={{ ios: 'clock.arrow.circlepath', android: 'history' }}
          title="Ton carnet de concerts"
          message="Connecte-toi pour ajouter tes concerts passés à ton historique."
        />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      <AddConcertForm editId={editId} />
    </>
  );
}

function AddConcertForm({ editId }: { editId: string | null }) {
  const router = useRouter();
  const save = useSavePastConcert();
  const setAttended = useSetAttended();

  const [step, setStep] = useState<Step>('artist');
  const [artist, setArtist] = useState<Choice | null>(null);
  const [dateText, setDateText] = useState('');
  const [city, setCity] = useState<Choice | null>(null);
  const [venue, setVenue] = useState<VenueChoice>(null);
  const [artistText, setArtistText] = useState('');
  const [cityText, setCityText] = useState('');
  const [venueText, setVenueText] = useState('');

  // Correction : préremplissage une fois le concert chargé (ajusté pendant le rendu, sans effet).
  const edited = useEvent(editId ?? '');
  const [prefilledId, setPrefilledId] = useState<string | null>(null);
  if (editId && edited.data && prefilledId !== editId) {
    const event = edited.data;
    const headliner = sortLineup(event.lineup)[0]?.artist;
    const paris = getParisDate(new Date(event.starts_at));
    setPrefilledId(editId);
    if (headliner) setArtist({ id: headliner.id, name: headliner.name });
    setDateText(isoToDateInput(`${paris.year}-${String(paris.month).padStart(2, '0')}-${String(paris.day).padStart(2, '0')}`));
    if (event.venue) {
      setCity({ id: event.venue.city.id, name: event.venue.city.name });
      setVenue(event.venue.name === 'Lieu non précisé' ? 'unknown' : { id: event.venue.id, name: event.venue.name });
    }
    setStep('place');
  }

  const date = parseDateInput(dateText);
  const matches = usePastConcertMatches(step === 'matches' ? (artist?.id ?? null) : null, date);
  // Aucun concert connu à cette date : on passe directement au lieu.
  const shownStep: Step = step === 'matches' && matches.data?.length === 0 ? 'place' : step;

  const goToDate = (choice: Choice) => {
    haptics.select();
    setArtist(choice);
    setStep('date');
  };
  const afterDate = () => setStep(artist?.id && !editId ? 'matches' : 'place');

  const pickExisting = (eventId: string) => {
    setAttended.mutate(
      { eventId, attended: true },
      {
        onSuccess: () => {
          haptics.success();
          router.back();
        },
        onError: () => Alert.alert('Concert non ajouté', 'Vérifie ta connexion internet et réessaie.'),
      },
    );
  };

  const submit = () => {
    if (!artist || !date || !city) return;
    save.mutate(
      { eventId: editId ?? undefined, input: { artist, date, city, venue: venue === 'unknown' ? null : venue } },
      {
        onSuccess: ({ created, eventId }) => {
          haptics.success();
          if (editId) {
            // La correction remplace le concert : on ferme la modale sur la fiche du concert corrigé
            // (l'ancienne fiche n'existe plus).
            router.dismissTo({ pathname: '/concert/[id]', params: { id: eventId } });
            return;
          }
          if (!created) {
            Alert.alert('Déjà dans Vybe', 'Ce concert était déjà dans Vybe : on l’a ajouté à ton historique.');
          }
          router.back();
        },
      },
    );
  };

  const saveError = save.error
    ? save.error instanceof PastConcertError
      ? save.error.message
      : 'L’enregistrement a échoué. Vérifie ta connexion et réessaie.'
    : null;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.body}>
        {/* Récapitulatif (fixe) : chaque réponse se corrige d'un toucher. */}
        <View style={styles.summary}>
          <SummaryPill label={artist?.name ?? 'Artiste'} active={shownStep === 'artist'} onPress={() => setStep('artist')} />
          <SummaryPill
            label={date ? dateText : 'Date'}
            active={shownStep === 'date'}
            disabled={!artist}
            onPress={() => setStep('date')}
          />
          <SummaryPill
            label={city?.name ?? 'Lieu'}
            active={shownStep === 'place'}
            disabled={!artist || !date}
            onPress={() => setStep('place')}
          />
        </View>

        {/* Étapes de recherche : champ fixe, résultats qui défilent seuls (PickerList). */}
        {shownStep === 'artist' ? (
          <ArtistStep text={artistText} onChangeText={setArtistText} onChoose={goToDate} />
        ) : null}

        {shownStep === 'place' ? (
          <PlaceStep
            city={city}
            venue={venue}
            cityText={cityText}
            venueText={venueText}
            onChangeCityText={setCityText}
            onChangeVenueText={setVenueText}
            onChooseCity={(choice) => {
              haptics.select();
              setCity(choice);
              setVenue(null);
              setVenueText('');
            }}
            onChangeCity={() => {
              setCity(null);
              setVenue(null);
            }}
            onChooseVenue={(choice) => {
              haptics.select();
              setVenue(choice);
            }}
          />
        ) : null}

        {shownStep === 'date' || shownStep === 'matches' ? (
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {shownStep === 'date' ? (
              <View style={styles.step}>
                <Text style={styles.question}>Quand était-ce ?</Text>
                <TextField
                  label="Date du concert"
                  placeholder="JJ / MM / AAAA"
                  keyboardType="number-pad"
                  autoFocus
                  value={dateText}
                  onChangeText={(text) => setDateText(formatDateInput(text))}
                  error={dateText.replace(/\D/g, '').length === 8 && !date ? 'Une date passée, après 1950.' : null}
                  returnKeyType="next"
                  onSubmitEditing={() => date && afterDate()}
                />
                <SecondaryButton label="Continuer" disabled={!date} onPress={afterDate} />
              </View>
            ) : (
              <View style={styles.step}>
                {matches.data === undefined ? (
                  matches.error ? (
                    <>
                      <Text style={styles.hint}>Impossible de vérifier les concerts déjà connus.</Text>
                      <SecondaryButton label="Continuer" onPress={() => setStep('place')} />
                    </>
                  ) : (
                    <ActivityIndicator color={colors.textSecondary} accessibilityLabel="Recherche des concerts connus" />
                  )
                ) : (
                  <>
                    <Text style={styles.question}>C’est l’un de ceux-là ?</Text>
                    <Text style={styles.hint}>Touche-le pour l’ajouter à ton historique.</Text>
                    {matches.data.map((event) => (
                      <Ticket key={event.id} view={describeEvent(event)} onPress={() => pickExisting(event.id)} />
                    ))}
                    <SecondaryButton label="Non, il n’y est pas" onPress={() => setStep('place')} />
                  </>
                )}
              </View>
            )}
          </ScrollView>
        ) : null}
      </View>

      {/* Pied fixe (permis dans une modale) : la seule action lime de l'écran. */}
      {shownStep === 'place' ? (
        <SafeAreaView edges={['bottom']} style={styles.footer}>
          {saveError ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {saveError}
            </Text>
          ) : null}
          <PrimaryButton
            label={editId ? 'Enregistrer la correction' : 'Ajouter à mon historique'}
            loading={save.isPending}
            disabled={!artist || !date || !city}
            onPress={submit}
          />
        </SafeAreaView>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function SummaryPill({
  label,
  active,
  disabled = false,
  onPress,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      accessibilityHint="Modifier cette réponse"
      style={({ pressed }) => [
        styles.pill,
        active && styles.pillActive,
        (pressed || disabled) && styles.pressed,
      ]}>
      <Text style={[styles.pillLabel, active && styles.pillLabelActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function ArtistStep({
  text,
  onChangeText,
  onChoose,
}: {
  text: string;
  onChangeText: (text: string) => void;
  onChoose: (choice: Choice) => void;
}) {
  const { data, isFetching } = useHistoryArtistSearch(text);
  const typed = text.trim();
  const canSearch = typed.length >= MIN_QUERY_LENGTH;
  const rows: PickerRow[] = canSearch
    ? [
        ...(data ?? []).map((choice) => ({ key: choice.id ?? choice.name, label: choice.name, onPress: () => onChoose(choice) })),
        ...(!hasExactMatch(data, typed) && !isFetching
          ? [{ key: 'add', label: `Ajouter « ${typed} »`, isAdd: true, onPress: () => onChoose({ id: null, name: typed }) }]
          : []),
      ]
    : [];

  return (
    <PickerList
      question="Quel artiste ?"
      label="Artiste"
      placeholder="Ex. Orelsan"
      autoFocus
      text={text}
      onChangeText={onChangeText}
      rows={rows}
      loading={canSearch && isFetching}
      emptyHint="Tape au moins deux lettres du nom de l’artiste."
    />
  );
}

function PlaceStep({
  city,
  venue,
  cityText,
  venueText,
  onChangeCityText,
  onChangeVenueText,
  onChooseCity,
  onChangeCity,
  onChooseVenue,
}: {
  city: Choice | null;
  venue: VenueChoice;
  cityText: string;
  venueText: string;
  onChangeCityText: (text: string) => void;
  onChangeVenueText: (text: string) => void;
  onChooseCity: (choice: Choice) => void;
  onChangeCity: () => void;
  onChooseVenue: (choice: VenueChoice) => void;
}) {
  const cities = useHistoryCitySearch(city ? '' : cityText);
  const venues = useHistoryVenueSearch(city?.id ?? null, venueText);
  const typedCity = cityText.trim();
  const typedVenue = venueText.trim();
  const isVenueSelected = (choice: Choice) =>
    venue !== null && venue !== 'unknown' && (venue.id ? venue.id === choice.id : venue.name === choice.name);

  if (!city) {
    const canSearch = typedCity.length >= MIN_QUERY_LENGTH;
    const rows: PickerRow[] = canSearch
      ? [
          ...(cities.data ?? []).map((choice) => ({
            key: choice.id ?? choice.name,
            label: choice.name,
            onPress: () => onChooseCity(choice),
          })),
          ...(!hasExactMatch(cities.data, typedCity) && !cities.isFetching
            ? [{ key: 'add', label: `Ajouter « ${typedCity} »`, isAdd: true, onPress: () => onChooseCity({ id: null, name: typedCity }) }]
            : []),
        ]
      : [];
    return (
      <PickerList
        question="Dans quelle ville ?"
        label="Ville"
        placeholder="Ex. Nantes"
        autoFocus
        text={cityText}
        onChangeText={onChangeCityText}
        rows={rows}
        loading={canSearch && cities.isFetching}
        emptyHint="Tape au moins deux lettres du nom de la ville."
      />
    );
  }

  const newVenue = venue !== null && venue !== 'unknown' && venue.id === null ? venue : null;
  const rows: PickerRow[] = [
    { key: 'unknown', label: 'Je ne sais plus', selected: venue === 'unknown', onPress: () => onChooseVenue('unknown') },
    // Une salle à créer, choisie juste avant : reste visible et cochée.
    ...(newVenue ? [{ key: 'new', label: newVenue.name, selected: true, onPress: () => onChooseVenue(null) }] : []),
    ...(city.id ? (venues.data ?? []) : []).map((choice) => ({
      key: choice.id ?? choice.name,
      label: choice.name,
      selected: isVenueSelected(choice),
      onPress: () => onChooseVenue(choice),
    })),
    ...(typedVenue.length >= MIN_QUERY_LENGTH && !hasExactMatch(venues.data, typedVenue) && !venues.isFetching
      ? [{ key: 'add', label: `Ajouter « ${typedVenue} »`, isAdd: true, onPress: () => onChooseVenue({ id: null, name: typedVenue }) }]
      : []),
  ];

  return (
    <PickerList
      question="Dans quelle salle ?"
      header={
        <View style={styles.cityRow}>
          <Text style={styles.hint}>
            À {city.name} · facultatif
          </Text>
          <Pressable onPress={onChangeCity} accessibilityRole="button" hitSlop={spacing.sm}>
            <Text style={styles.link}>Changer de ville</Text>
          </Pressable>
        </View>
      }
      label="Salle"
      placeholder="Chercher une salle"
      text={venueText}
      onChangeText={onChangeVenueText}
      rows={rows}
      loading={venues.isFetching}
      emptyHint=""
      resultsTitle={city.id ? `Salles à ${city.name}` : 'Salle'}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  body: {
    flex: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  scroll: {
    paddingBottom: spacing.xxl,
  },
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  pill: {
    maxWidth: '100%',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
  },
  pillActive: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  pillLabel: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  pillLabelActive: {
    color: colors.background,
  },
  pressed: {
    opacity: opacity.pressed,
  },
  step: {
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
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  link: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  footer: {
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.alert,
  },
});
