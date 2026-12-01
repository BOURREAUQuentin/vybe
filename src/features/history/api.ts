// Historique (V1.5) : lignes de user_events au statut « attended » (« J'y étais »).
// RLS : chacun ne lit et n'écrit que ses lignes ; la base n'accepte « attended » que pour un concert
// passé. Un concert retiré par Ticketmaster reste lisible pour qui l'a (règle de lecture des concerts).

import { EVENT_LIST_SELECT, type EventListItem } from '@/features/events/api';
import { getParisDate } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

/** Concerts « J'y étais », du plus récent au plus ancien. */
export async function fetchHistory(): Promise<EventListItem[]> {
  const { data, error } = await supabase
    .from('user_events')
    .select(`event_id, event:events ( ${EVENT_LIST_SELECT} )` as const)
    .eq('status', 'attended');
  if (error) throw new Error(error.message);
  return data
    .map((row): EventListItem | null => row.event)
    .filter((event): event is EventListItem => event !== null)
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
}

/**
 * « J'y étais » : le concert passe dans l'historique (et quitte l'agenda s'il y était), ou en est
 * retiré. Ne retire jamais une envie ni un « j'y vais ».
 */
export async function setAttended(eventId: string, attended: boolean): Promise<void> {
  const { error } = attended
    ? await supabase.from('user_events').upsert({ event_id: eventId, status: 'attended' }, { onConflict: 'user_id,event_id' })
    : await supabase.from('user_events').delete().eq('event_id', eventId).eq('status', 'attended');
  if (error) throw new Error(error.message);
}

export type YearSection = { key: string; title: string; year: number; data: EventListItem[] };

/** Regroupe par année (heure de Paris), dans l'ordre de la liste (déjà triée). */
export function groupByYear(events: EventListItem[]): YearSection[] {
  const sections: YearSection[] = [];
  for (const event of events) {
    const year = getParisDate(new Date(event.starts_at)).year;
    const last = sections[sections.length - 1];
    if (last?.year === year) last.data.push(event);
    else sections.push({ key: String(year), title: String(year), year, data: [event] });
  }
  for (const section of sections) {
    const count = section.data.length;
    section.title = `${section.year} · ${count} concert${count > 1 ? 's' : ''}`;
  }
  return sections;
}
