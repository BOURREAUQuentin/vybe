import { useQuery } from '@tanstack/react-query';

import { agendaKeys, useStatusMutation } from '@/features/agenda/useAgenda';
import { useAuth } from '@/features/auth/AuthContext';

import { fetchHistory, setAttended } from './api';

/** Concerts « J'y étais » (onglet Historique). */
export function useHistory() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: agendaKeys.history(userId),
    queryFn: fetchHistory,
    enabled: userId !== null,
  });
}

/**
 * « J'y étais » : ajouter à l'historique (le concert quitte l'agenda) ou retirer. Statuts mis à jour
 * immédiatement ; l'agenda et l'historique sont rechargés. Retrait « en douceur » comme l'agenda :
 * la liste de l'historique n'est pas rechargée au retrait (la ligne « Annuler » reste affichée).
 */
export function useSetAttended() {
  return useStatusMutation<{ eventId: string; attended: boolean }>(
    ({ eventId, attended }) => setAttended(eventId, attended),
    ({ attended }, current) => (attended ? 'attended' : current === 'attended' ? null : (current ?? null)),
    () => false,
    ({ attended }) => (attended ? ['list', 'history'] : []),
  );
}
