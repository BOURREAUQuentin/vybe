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

import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { HeartButton } from '@/components/HeartButton';
import { IconButton } from '@/components/IconButton';
import { MonthHeader } from '@/components/MonthHeader';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SignInPrompt } from '@/components/SignInPrompt';
import { Ticket } from '@/components/Ticket';
import { TicketSkeleton } from '@/components/TicketSkeleton';
import { UndoRow } from '@/components/UndoRow';
import { useAgenda, useMyEventStatuses } from '@/features/agenda/useAgenda';
import { useAuth } from '@/features/auth/AuthContext';
import type { EventListItem } from '@/features/events/api';
import { describeEvent } from '@/features/events/eventView';
import { getLineupLabels } from '@/features/events/lineup';
import { groupByYear, type YearSection } from '@/features/history/api';
import { useHistory, useSetAttended } from '@/features/history/useHistory';
import { useTabBarSpace } from '@/lib/useTabBarSpace';
import { useTabScrollToTop } from '@/lib/useTabScrollToTop';
import { colors, fonts, fontSizes, spacing } from '@/theme/tokens';

/** Délai pendant lequel « Annuler » reste proposé après un retrait. */
const UNDO_DELAY_MS = 4000;

// Onglet « Historique » (V1.5) : concerts où l'utilisateur est allé (« J'y étais »), par année,
// du plus récent au plus ancien. « + » : ajouter un concert passé (écran add-concert).
export default function HistoryScreen() {
  const router = useRouter();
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
        icon={{ ios: 'clock.arrow.circlepath', android: 'history' }}
        title="Ton carnet de concerts"
        message="Connecte-toi pour garder la trace des concerts où tu es allé, même les plus anciens."
      />
    );
  } else {
    body = <HistoryContent />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader
        title="Historique"
        action={
          userId ? (
            <IconButton
              icon={{ ios: 'plus', android: 'add' }}
              accessibilityLabel="Ajouter un concert passé"
              onPress={() => router.push('/add-concert')}
            />
          ) : undefined
        }
      />
      {body}
    </SafeAreaView>
  );
}

function HistoryContent() {
  const router = useRouter();
  const { data, error, isRefetching, refetch } = useHistory();
  const { data: statuses } = useMyEventStatuses();
  const agenda = useAgenda();
  const setAttended = useSetAttended();
  const bottomSpace = useTabBarSpace();
  // Re-toucher l'onglet Historique remonte la liste tout en haut.
  const listRef = useRef<SectionList<EventListItem, YearSection>>(null);
  useTabScrollToTop(() => listRef.current?.getScrollResponder()?.scrollTo({ y: 0, animated: true }));

  // Concerts retirés depuis cet onglet, encore affichés avec « Annuler ».
  const [pending, setPending] = useState<Set<string>>(new Set());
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
      const next = new Set(current);
      next.delete(eventId);
      return next;
    });
  };

  const remove = (eventId: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPending((current) => new Set(current).add(eventId));
    timers.current.set(
      eventId,
      setTimeout(() => stopPending(eventId), UNDO_DELAY_MS),
    );
    setAttended.mutate(
      { eventId, attended: false },
      {
        onError: () => {
          stopPending(eventId);
          Alert.alert('Concert non retiré', 'Vérifie ta connexion internet et réessaie.');
        },
      },
    );
  };

  const undo = (eventId: string) => {
    stopPending(eventId);
    setAttended.mutate(
      { eventId, attended: true },
      { onError: () => Alert.alert('Concert non remis', 'Vérifie ta connexion internet et réessaie.') },
    );
  };

  // Concerts affichés : dans l'historique, ou retirés depuis cet onglet il y a moins de 4 s.
  const isAttended = (eventId: string) => statuses?.[eventId] === 'attended';
  const visible = data?.filter((event) => isAttended(event.id) || pending.has(event.id)) ?? [];
  const sections = groupByYear(visible);
  const total = visible.filter((event) => isAttended(event.id)).length;
  const toConfirm = agenda.data?.past.length ?? 0;

  if (data === undefined) {
    return error ? (
      <ErrorState title="Impossible de charger ton historique" onRetry={() => refetch()} />
    ) : (
      <View style={styles.skeletons} accessibilityLabel="Chargement de ton historique">
        <TicketSkeleton />
        <TicketSkeleton />
        <TicketSkeleton />
      </View>
    );
  }

  if (sections.length === 0) {
    return (
      <EmptyState
        title="Ton historique est vide"
        message={
          toConfirm > 0
            ? `${toConfirm} concert${toConfirm > 1 ? 's' : ''} passé${toConfirm > 1 ? 's' : ''} de ton agenda attend${toConfirm > 1 ? 'ent' : ''} ta réponse à « Tu y étais ? ».`
            : 'Après un concert, confirme « J’y étais » : il rejoindra ton historique. Tu pourras aussi y ajouter tes concerts passés.'
        }
        action={
          toConfirm > 0
            ? { label: 'Voir mon agenda', onPress: () => router.navigate('/(agenda)/agenda') }
            : { label: 'Ajouter un concert passé', onPress: () => router.push('/add-concert') }
        }
      />
    );
  }

  return (
    <SectionList<EventListItem, YearSection>
      ref={listRef}
      sections={sections}
      keyExtractor={(event) => event.id}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => <MonthHeader title={section.title} />}
      ItemSeparatorComponent={Separator}
      renderItem={({ item }) =>
        pending.has(item.id) && !isAttended(item.id) ? (
          <View style={styles.item}>
            <UndoRow
              message={`${getLineupLabels(item.name, item.lineup).title} retiré de ton historique`}
              onUndo={() => undo(item.id)}
            />
          </View>
        ) : (
          <View style={styles.item}>
            {/* Billet normal (pas estompé : ce sont des souvenirs, toute la liste est passée) ; un
                concert annulé garde son style. La coche blanche retire de l'historique (« Annuler »). */}
            <Ticket
              view={item.status === 'cancelled' ? describeEvent(item) : { ...describeEvent(item), status: 'on_sale' }}
              onPress={() => router.push({ pathname: '/concert/[id]', params: { id: item.id } })}
              action={
                <HeartButton
                  icon={{ ios: 'checkmark', android: 'check' }}
                  accessibilityLabel={`Retirer ${getLineupLabels(item.name, item.lineup).title} de mon historique`}
                  onPress={() => remove(item.id)}
                />
              }
            />
          </View>
        )
      }
      ListHeaderComponent={
        <Text style={styles.count}>
          {total > 0 ? `${total} concert${total > 1 ? 's' : ''}` : 'Aucun concert dans ton historique'}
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
  separator: {
    height: spacing.sm,
  },
});
