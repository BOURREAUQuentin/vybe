import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  LayoutAnimation,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AttendedPrompt } from '@/components/AttendedPrompt';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { HeartButton } from '@/components/HeartButton';
import { MonthHeader } from '@/components/MonthHeader';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SectionTitle } from '@/components/SectionTitle';
import { SignInPrompt } from '@/components/SignInPrompt';
import { Ticket } from '@/components/Ticket';
import { TicketSkeleton } from '@/components/TicketSkeleton';
import { UndoRow } from '@/components/UndoRow';
import { useAuth } from '@/features/auth/AuthContext';
import { groupEventsByMonth, type MonthSection } from '@/features/discover/sections';
import type { EventListItem } from '@/features/events/api';
import { describeEvent } from '@/features/events/eventView';
import { getLineupLabels } from '@/features/events/lineup';
import type { AgendaStatus } from '@/features/agenda/api';
import { useAgenda, useAgendaMarks, useSetGoing, useToggleWishlist } from '@/features/agenda/useAgenda';
import { useSetAttended } from '@/features/history/useHistory';
import { haptics } from '@/lib/haptics';
import { useTabBarSpace } from '@/lib/useTabBarSpace';
import { useTabScrollToTop } from '@/lib/useTabScrollToTop';
import { colors, fonts, fontSizes, spacing } from '@/theme/tokens';

/** Délai pendant lequel « Annuler » reste proposé après un retrait. */
const UNDO_DELAY_MS = 4000;

type AgendaSection = MonthSection & {
  /** Titre de groupe (« J'y vais », « Envies ») au-dessus du premier mois du groupe. */
  heading?: string;
  past?: boolean;
};

// Onglet « Agenda » (V1.5, ex-« Envies » de la V1.3) : « J'y vais » puis « Envies » à venir, par
// mois, puis les concerts déjà passés, avec « Tu y étais ? » (Oui → historique, Non → retiré).
export default function AgendaScreen() {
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
        icon={{ ios: 'calendar', android: 'calendar_month' }}
        title="Ton agenda de concerts"
        message="Connecte-toi pour garder les concerts où tu vas et ceux qui te font envie."
      />
    );
  } else {
    body = <AgendaContent />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="Agenda" />
      {body}
    </SafeAreaView>
  );
}

/** Groupe de concerts par mois, le premier mois portant le titre du groupe. */
function groupSections(events: EventListItem[], heading: string, prefix: string): AgendaSection[] {
  return groupEventsByMonth(events).map((section, index) => ({
    ...section,
    key: `${prefix}-${section.key}`,
    heading: index === 0 ? heading : undefined,
  }));
}

// Retrait avec annulation : ♥ → la carte devient une ligne « … retiré · Annuler »,
// qui disparaît d'elle-même après quelques secondes. Un concert retiré depuis sa fiche
// disparaît directement (le choix a déjà été fait sur la fiche).
function AgendaContent() {
  const router = useRouter();
  const { data, error, isRefetching, refetch } = useAgenda();
  const markOf = useAgendaMarks();
  const toggle = useToggleWishlist();
  const setGoing = useSetGoing();
  const setAttended = useSetAttended();
  const bottomSpace = useTabBarSpace();
  // Re-toucher l'onglet Agenda remonte la liste tout en haut.
  const listRef = useRef<SectionList<EventListItem, AgendaSection>>(null);
  useTabScrollToTop(() => listRef.current?.getScrollResponder()?.scrollTo({ y: 0, animated: true }));

  // Concerts retirés depuis cet onglet, encore affichés avec « Annuler » (et leur statut d'avant).
  const [pending, setPending] = useState<Map<string, AgendaStatus>>(new Map());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const activeTimers = timers.current;
    return () => activeTimers.forEach((timer) => clearTimeout(timer));
  }, []);

  const stopPending = (eventId: string) => {
    clearTimeout(timers.current.get(eventId));
    timers.current.delete(eventId);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPending((current) => {
      const next = new Map(current);
      next.delete(eventId);
      return next;
    });
  };

  const remove = (eventId: string) => {
    const previous = markOf(eventId) ?? 'wishlist';
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPending((current) => new Map(current).set(eventId, previous));
    timers.current.set(
      eventId,
      setTimeout(() => stopPending(eventId), UNDO_DELAY_MS),
    );
    toggle.mutate(
      { eventId, add: false },
      {
        onError: () => {
          stopPending(eventId); // le cœur revient : la carte réapparaît telle quelle
          Alert.alert('Concert non retiré', 'Vérifie ta connexion internet et réessaie.');
        },
      },
    );
  };

  // « Annuler » : le concert revient avec son statut d'avant (envie ou j'y vais).
  const undo = (eventId: string) => {
    const previous = pending.get(eventId) ?? 'wishlist';
    stopPending(eventId);
    const onError = () => Alert.alert('Concert non remis', 'Vérifie ta connexion internet et réessaie.');
    if (previous === 'going') setGoing.mutate({ eventId, going: true }, { onError });
    else toggle.mutate({ eventId, add: true }, { onError });
  };

  // « Tu y étais ? » → Oui : le concert part dans l'historique (et quitte l'agenda).
  const confirmAttended = (eventId: string) => {
    haptics.success();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAttended.mutate(
      { eventId, attended: true },
      { onError: () => Alert.alert('Concert non ajouté à ton historique', 'Vérifie ta connexion internet et réessaie.') },
    );
  };

  // Concerts affichés : dans l'agenda, ou retirés depuis cet onglet il y a moins de 4 s.
  const isVisible = (event: EventListItem) => markOf(event.id) !== null || pending.has(event.id);
  const going = data?.going.filter(isVisible) ?? [];
  const wishlist = data?.wishlist.filter(isVisible) ?? [];
  const past = data?.past.filter(isVisible) ?? [];
  const sections: AgendaSection[] = [
    ...groupSections(going, 'J’y vais', 'going'),
    ...groupSections(wishlist, 'Envies', 'wishlist'),
    ...(past.length > 0 ? [{ key: 'past', title: 'Déjà passés', data: past, past: true }] : []),
  ];
  const upcomingCount = going.length + wishlist.length;

  if (data === undefined) {
    return error ? (
      <ErrorState title="Impossible de charger ton agenda" onRetry={() => refetch()} />
    ) : (
      <View style={styles.skeletons} accessibilityLabel="Chargement de ton agenda">
        <TicketSkeleton />
        <TicketSkeleton />
        <TicketSkeleton />
      </View>
    );
  }

  if (sections.length === 0) {
    return (
      <EmptyState
        title="Ton agenda est vide"
        message="Sur la fiche d’un concert, touche « J’y vais » ou le ♡ pour le retrouver ici."
        action={{ label: 'Découvrir des concerts', onPress: () => router.navigate('/') }}
      />
    );
  }

  return (
    <SectionList<EventListItem, AgendaSection>
      ref={listRef}
      sections={sections}
      keyExtractor={(event) => event.id}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => (
        <View>
          {section.heading ? (
            <View style={styles.heading}>
              <SectionTitle title={section.heading} />
            </View>
          ) : null}
          <MonthHeader title={section.title} />
        </View>
      )}
      ItemSeparatorComponent={Separator}
      renderItem={({ item, section }) =>
        pending.has(item.id) && markOf(item.id) === null ? (
          <View style={styles.undoRow}>
            <UndoRow
              message={`${getLineupLabels(item.name, item.lineup).title} retiré de ton agenda`}
              onUndo={() => undo(item.id)}
            />
          </View>
        ) : (
          <View style={styles.item}>
            {/* Billet ; un concert déjà passé prend le talon et la pastille « Passé ». Le cœur est
                dans le billet : on retire comme on a ajouté. « J'y vais » garde sa pastille. */}
            <Ticket
              view={section.past ? { ...describeEvent(item), status: 'past' } : describeEvent(item)}
              mark={markOf(item.id) === 'going' ? 'going' : null}
              onPress={() => router.push({ pathname: '/concert/[id]', params: { id: item.id } })}
              action={
                <HeartButton
                  accessibilityLabel={`Retirer ${getLineupLabels(item.name, item.lineup).title} de mon agenda`}
                  onPress={() => remove(item.id)}
                />
              }
            />
            {/* Concert passé (sauf annulé) : on demande s'il a eu lieu pour toi (V1.5). */}
            {section.past && item.status !== 'cancelled' ? (
              <AttendedPrompt
                title={getLineupLabels(item.name, item.lineup).title}
                onYes={() => confirmAttended(item.id)}
                onNo={() => remove(item.id)}
              />
            ) : null}
          </View>
        )
      }
      ListHeaderComponent={
        <Text style={styles.count}>
          {upcomingCount > 0
            ? `${upcomingCount} concert${upcomingCount > 1 ? 's' : ''} à venir`
            : 'Aucun concert à venir dans ton agenda'}
        </Text>
      }
      contentContainerStyle={[styles.listContent, { paddingBottom: bottomSpace }]}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => {
            void refetch();
          }}
          tintColor={colors.text}
        />
      }
    />
  );
}

function Separator() {
  return <View style={styles.separator} />;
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
  skeletons: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  count: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.md,
    color: colors.text,
    paddingHorizontal: spacing.md,
  },
  item: {
    paddingHorizontal: spacing.md,
  },
  undoRow: {
    paddingHorizontal: spacing.md,
  },
  separator: {
    height: spacing.sm,
  },
  heading: {
    paddingTop: spacing.lg,
  },
});
