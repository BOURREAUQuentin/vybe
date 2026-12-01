import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthContext';
import { suggestNotifications } from '@/features/notifications/suggestion';

import {
  addToAgenda,
  fetchAgenda,
  fetchMyEventStatuses,
  removeFromAgenda,
  setGoing,
  type Agenda,
  type AgendaStatus,
  type EventStatus,
} from './api';

// Clés de cache du compte : ['me', userId, …] (effacées à la déconnexion).
export const agendaKeys = {
  all: (userId: string | null) => ['me', userId, 'events'] as const,
  statuses: (userId: string | null) => ['me', userId, 'events', 'statuses'] as const,
  list: (userId: string | null) => ['me', userId, 'events', 'agenda'] as const,
  history: (userId: string | null) => ['me', userId, 'events', 'history'] as const,
};

type Statuses = Record<string, EventStatus>;

/** Statut de chaque concert enregistré (envie, j'y vais, j'y étais). */
export function useMyEventStatuses() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: agendaKeys.statuses(userId),
    queryFn: fetchMyEventStatuses,
    enabled: userId !== null,
  });
}

/** Concerts dans l'agenda (envie ou j'y vais) : état des cœurs ♥. */
export function useAgendaIds() {
  const query = useMyEventStatuses();
  const data = query.data
    ? Object.keys(query.data).filter((id) => query.data[id] === 'wishlist' || query.data[id] === 'going')
    : undefined;
  return { ...query, data };
}

/** Marque d'un concert dans l'agenda (pastille des billets) : envie, j'y vais, ou rien. */
export function useAgendaMarks(): (eventId: string) => AgendaStatus | null {
  const { data } = useMyEventStatuses();
  return (eventId) => {
    const status = data?.[eventId];
    return status === 'wishlist' || status === 'going' ? status : null;
  };
}

/** Concerts « J'y vais » : pastille « ✓ J'y vais » des billets. */
export function useGoingIds() {
  const query = useMyEventStatuses();
  const data = query.data ? Object.keys(query.data).filter((id) => query.data[id] === 'going') : undefined;
  return { ...query, data };
}

/** Concerts de l'agenda (onglet Agenda). */
export function useAgenda() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: agendaKeys.list(userId),
    queryFn: fetchAgenda,
    enabled: userId !== null,
  });
}

type ListName = 'list' | 'history';

/**
 * Mise à jour immédiate des statuts, puis retour à l'état précédent en cas d'échec.
 * reloadLists : listes à recharger ensuite (agenda, historique).
 */
export function useStatusMutation<V extends { eventId: string }>(
  mutationFn: (variables: V) => Promise<void>,
  nextStatus: (variables: V, current: EventStatus | undefined) => EventStatus | null,
  suggestWhen: (variables: V) => boolean,
  reloadLists: (variables: V) => ListName[],
) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const key = agendaKeys.statuses(userId);

  return useMutation({
    mutationFn,
    onMutate: async (variables: V) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Statuses>(key);
      queryClient.setQueryData<Statuses>(key, (current = {}) => {
        const next = { ...current };
        const status = nextStatus(variables, current[variables.eventId]);
        if (status) next[variables.eventId] = status;
        else delete next[variables.eventId];
        return next;
      });
      return { previous };
    },
    onSuccess: (_data, variables) => {
      if (suggestWhen(variables)) suggestNotifications(); // V1.4 : propose les notifications au bon moment
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(key, context?.previous);
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: key });
      for (const list of reloadLists(variables)) {
        void queryClient.invalidateQueries({ queryKey: agendaKeys[list](userId) });
      }
    },
  });
}

/**
 * Cœur ♥ : ajouter en envie / retirer de l'agenda.
 *
 * Retrait « en douceur » : la liste de l'onglet Agenda n'est PAS rechargée au retrait.
 * La carte reste affichée, estompée avec un cœur vide (un nouveau toucher la remet) ;
 * elle disparaît au prochain rafraîchissement. Un ajout, lui, recharge la liste.
 */
export function useToggleWishlist() {
  return useStatusMutation<{ eventId: string; add: boolean }>(
    ({ eventId, add }) => (add ? addToAgenda(eventId) : removeFromAgenda(eventId)),
    ({ add }, current) => (add ? (current ?? 'wishlist') : current === 'attended' ? 'attended' : null),
    ({ add }) => add,
    ({ add }) => (add ? ['list'] : []),
  );
}

/** « J'y vais » : marquer / ramener en simple envie. La liste est rechargée (changement de section). */
export function useSetGoing() {
  return useStatusMutation<{ eventId: string; going: boolean }>(
    ({ eventId, going }) => setGoing(eventId, going),
    ({ going }) => (going ? 'going' : 'wishlist'),
    ({ going }) => going,
    () => ['list'],
  );
}

export type { Agenda };
