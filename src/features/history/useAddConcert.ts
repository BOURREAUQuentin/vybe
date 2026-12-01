import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { agendaKeys } from '@/features/agenda/useAgenda';
import { useAuth } from '@/features/auth/AuthContext';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

import {
  addPastConcert,
  canEditMyConcert,
  deleteMyConcert,
  findPastConcerts,
  searchHistoryArtists,
  searchHistoryCities,
  searchHistoryVenues,
  updateMyConcert,
  type PastConcertInput,
} from './addConcert';

const DEBOUNCE_MS = 250;
const MIN_QUERY_LENGTH = 2;

// Recherches du catalogue (pas de données du compte) : clés hors ['me', …].
const addConcertKeys = {
  artists: (query: string) => ['history-search', 'artists', query] as const,
  cities: (query: string) => ['history-search', 'cities', query] as const,
  venues: (cityId: string, query: string) => ['history-search', 'venues', cityId, query] as const,
  matches: (artistId: string, date: string) => ['history-search', 'matches', artistId, date] as const,
};

/** Autocomplétion des artistes (à partir de 2 lettres). */
export function useHistoryArtistSearch(text: string) {
  const query = useDebouncedValue(text.trim(), DEBOUNCE_MS);
  return useQuery({
    queryKey: addConcertKeys.artists(query.toLowerCase()),
    queryFn: () => searchHistoryArtists(query),
    enabled: query.length >= MIN_QUERY_LENGTH,
    placeholderData: keepPreviousData,
  });
}

/** Autocomplétion des villes (à partir de 2 lettres). */
export function useHistoryCitySearch(text: string) {
  const query = useDebouncedValue(text.trim(), DEBOUNCE_MS);
  return useQuery({
    queryKey: addConcertKeys.cities(query.toLowerCase()),
    queryFn: () => searchHistoryCities(query),
    enabled: query.length >= MIN_QUERY_LENGTH,
    placeholderData: keepPreviousData,
  });
}

/** Salles d'une ville (toutes tant que rien n'est tapé). */
export function useHistoryVenueSearch(cityId: string | null, text: string) {
  const query = useDebouncedValue(text.trim(), DEBOUNCE_MS);
  return useQuery({
    queryKey: addConcertKeys.venues(cityId ?? '', query.toLowerCase()),
    queryFn: () => searchHistoryVenues(cityId ?? '', query),
    enabled: cityId !== null,
    placeholderData: keepPreviousData,
  });
}

/** Concerts déjà connus pour cet artiste à cette date (± 1 jour). */
export function usePastConcertMatches(artistId: string | null, date: string | null) {
  return useQuery({
    queryKey: addConcertKeys.matches(artistId ?? '', date ?? ''),
    queryFn: () => findPastConcerts(artistId ?? '', date ?? ''),
    enabled: artistId !== null && date !== null,
  });
}

/** Ajout (ou correction si eventId est donné) ; l'historique et les statuts sont rechargés. */
export function useSavePastConcert() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, eventId }: { input: PastConcertInput; eventId?: string }) =>
      eventId ? updateMyConcert(eventId, input) : addPastConcert(input),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: agendaKeys.all(userId) });
      void queryClient.invalidateQueries({ queryKey: ['history-search'] });
    },
  });
}

/** Vrai si je peux corriger / supprimer ce concert (saisi par moi, personne d'autre ne l'a). */
export function useCanEditMyConcert(eventId: string, enabled: boolean) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: [...agendaKeys.all(userId), 'editable', eventId] as const,
    queryFn: () => canEditMyConcert(eventId),
    enabled: enabled && userId !== null,
  });
}

export function useDeleteMyConcert() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteMyConcert,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: agendaKeys.all(userId) });
    },
  });
}
