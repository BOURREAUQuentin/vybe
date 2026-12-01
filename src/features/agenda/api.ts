// Agenda (V1.5, ex-liste d'envies de la V1.3) : lignes de user_events avec le statut « wishlist »
// (envie) ou « going » (j'y vais). Un concert a UN seul statut par compte. « attended » (j'y étais)
// relève de l'historique (étape 5) et n'est jamais modifié ici.
// RLS : chacun ne lit et n'écrit que ses lignes ; user_id est rempli par la base. La base vérifie
// aussi qu'on ne met « going » que sur un concert à venir.

import { EVENT_LIST_SELECT, type EventListItem } from '@/features/events/api';
import { supabase } from '@/lib/supabase';

export type EventStatus = 'wishlist' | 'going' | 'attended';
export type AgendaStatus = Exclude<EventStatus, 'attended'>;
const AGENDA_STATUSES: AgendaStatus[] = ['wishlist', 'going'];

/** Statut de chaque concert enregistré (requête légère : cœurs, pastilles, boutons). */
export async function fetchMyEventStatuses(): Promise<Record<string, EventStatus>> {
  const { data, error } = await supabase.from('user_events').select('event_id, status');
  if (error) throw new Error(error.message);
  return Object.fromEntries(data.map((row) => [row.event_id, row.status]));
}

export type Agenda = {
  /** « J'y vais », à venir, du plus proche au plus lointain. */
  going: EventListItem[];
  /** Envies à venir, du plus proche au plus lointain. */
  wishlist: EventListItem[];
  /** Envies et « j'y vais » déjà passés, du plus récent au plus ancien. */
  past: EventListItem[];
  /** Statut de chaque concert de l'agenda (pour la pastille « J'y vais » des passés). */
  statusById: Record<string, AgendaStatus>;
};

/**
 * Concerts de l'agenda, avec salle et affiche, répartis au moment de la requête. Un concert masqué
 * entre-temps (is_hidden) n'est pas renvoyé par la base : il est ignoré.
 */
export async function fetchAgenda(): Promise<Agenda> {
  const { data, error } = await supabase
    .from('user_events')
    .select(`event_id, status, event:events ( ${EVENT_LIST_SELECT} )` as const)
    .in('status', AGENDA_STATUSES);
  if (error) throw new Error(error.message);

  const now = Date.now();
  const rows = data
    .filter((row): row is typeof row & { event: EventListItem } => row.event !== null)
    .sort((a, b) => a.event.starts_at.localeCompare(b.event.starts_at));
  const isPast = (event: EventListItem) => new Date(event.starts_at).getTime() < now;
  const statusById: Record<string, AgendaStatus> = {};
  for (const row of rows) if (row.status !== 'attended') statusById[row.event.id] = row.status;

  return {
    going: rows.filter((row) => row.status === 'going' && !isPast(row.event)).map((row) => row.event),
    wishlist: rows.filter((row) => row.status === 'wishlist' && !isPast(row.event)).map((row) => row.event),
    past: rows.filter((row) => isPast(row.event)).map((row) => row.event).reverse(),
    statusById,
  };
}

/** Cœur : ajoute en envie (sans toucher un statut déjà présent). */
export async function addToAgenda(eventId: string): Promise<void> {
  const { error } = await supabase
    .from('user_events')
    .upsert({ event_id: eventId, status: 'wishlist' }, { onConflict: 'user_id,event_id', ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}

/** Cœur : retire de l'agenda (envie ou j'y vais ; jamais un « j'y étais » de l'historique). */
export async function removeFromAgenda(eventId: string): Promise<void> {
  const { error } = await supabase
    .from('user_events')
    .delete()
    .eq('event_id', eventId)
    .in('status', AGENDA_STATUSES);
  if (error) throw new Error(error.message);
}

/** « J'y vais » : passe le concert en j'y vais (l'ajoute s'il n'y était pas), ou le ramène en envie. */
export async function setGoing(eventId: string, going: boolean): Promise<void> {
  const { error } = going
    ? await supabase.from('user_events').upsert({ event_id: eventId, status: 'going' }, { onConflict: 'user_id,event_id' })
    : await supabase.from('user_events').update({ status: 'wishlist' }).eq('event_id', eventId).eq('status', 'going');
  if (error) throw new Error(error.message);
}
