// Ajout d'un concert passé (V1.5, étape 6) : recherches réservées à l'historique (saisies des
// utilisateurs comprises), concerts déjà connus, puis add_past_concert / update_my_concert côté base.
// L'app n'écrit jamais directement dans le catalogue : tout passe par ces fonctions de la base.

import { EVENT_LIST_SELECT, type EventListItem } from '@/features/events/api';
import { getParisDate } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

/** Un choix de l'utilisateur : un élément existant (id), ou un nom à créer s'il est introuvable. */
export type Choice = { id: string | null; name: string };

export type PastConcertInput = {
  /** Date au format AAAA-MM-JJ. */
  date: string;
  artist: Choice;
  city: Choice;
  /** null : « Je ne sais plus » (Lieu non précisé). */
  venue: Choice | null;
};

const ARTIST_RESULTS = 8;
const CITY_RESULTS = 8;
const VENUE_RESULTS = 20;

export async function searchHistoryArtists(query: string): Promise<Choice[]> {
  const { data, error } = await supabase
    .rpc('search_history_artists', { search_query: query })
    .select('id, name')
    .range(0, ARTIST_RESULTS - 1);
  if (error) throw new Error(error.message);
  return data;
}

export async function searchHistoryCities(query: string): Promise<Choice[]> {
  const { data, error } = await supabase
    .rpc('search_history_cities', { search_query: query })
    .select('id, name')
    .range(0, CITY_RESULTS - 1);
  if (error) throw new Error(error.message);
  return data;
}

/** Salles d'une ville (toutes si la recherche est vide). */
export async function searchHistoryVenues(cityId: string, query: string): Promise<Choice[]> {
  const { data, error } = await supabase
    .rpc('search_history_venues', { p_city_id: cityId, search_query: query })
    .select('id, name')
    .range(0, VENUE_RESULTS - 1);
  if (error) throw new Error(error.message);
  return data;
}

/** Concerts passés déjà connus de cet artiste, à cette date ± 1 jour (importés ou saisis). */
export async function findPastConcerts(artistId: string, date: string): Promise<EventListItem[]> {
  const { data, error } = await supabase
    .rpc('search_past_concerts', { p_artist_id: artistId, p_date: date })
    .select(EVENT_LIST_SELECT)
    .range(0, 9);
  if (error) throw new Error(error.message);
  return data;
}

// ---------------------------------------------------------------------------
// Erreurs renvoyées par la base (« VYBE:<code> »)
// ---------------------------------------------------------------------------

const MESSAGES: Record<string, string> = {
  limit: 'Tu as ajouté 30 concerts aujourd’hui, reviens demain pour continuer.',
  date: 'La date doit être passée, et pas avant 1950.',
  artist: 'Choisis un artiste ou écris son nom.',
  city: 'Choisis une ville ou écris son nom.',
  venue: 'Cette salle n’est plus disponible : choisis-en une autre.',
  shared: 'Ce concert est déjà dans l’historique d’un autre membre : tu ne peux plus le modifier.',
};

export class PastConcertError extends Error {}

function toError(message: string): Error {
  const code = /VYBE:(\w+)/.exec(message)?.[1];
  return code && MESSAGES[code]
    ? new PastConcertError(MESSAGES[code])
    : new Error('L’enregistrement a échoué. Vérifie ta connexion et réessaie.');
}

function toParams(input: PastConcertInput) {
  return {
    p_date: input.date,
    p_artist_id: input.artist.id ?? undefined,
    p_artist_name: input.artist.id ? undefined : input.artist.name,
    p_city_id: input.venue?.id ? undefined : (input.city.id ?? undefined),
    p_city_name: input.venue?.id || input.city.id ? undefined : input.city.name,
    p_venue_id: input.venue?.id ?? undefined,
    p_venue_name: input.venue && !input.venue.id ? input.venue.name : undefined,
  };
}

export type PastConcertResult = { eventId: string; created: boolean };

function toResult(data: unknown): PastConcertResult {
  const value = (data ?? {}) as { event_id?: unknown; created?: unknown };
  return { eventId: String(value.event_id), created: value.created === true };
}

export async function addPastConcert(input: PastConcertInput): Promise<PastConcertResult> {
  const { data, error } = await supabase.rpc('add_past_concert', toParams(input));
  if (error) throw toError(error.message);
  return toResult(data);
}

export async function updateMyConcert(eventId: string, input: PastConcertInput): Promise<PastConcertResult> {
  const { data, error } = await supabase.rpc('update_my_concert', { p_event_id: eventId, ...toParams(input) });
  if (error) throw toError(error.message);
  return toResult(data);
}

export async function deleteMyConcert(eventId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_my_concert', { p_event_id: eventId });
  if (error) throw toError(error.message);
}

/** Vrai si j'ai saisi ce concert et que personne d'autre ne l'a dans son historique. */
export async function canEditMyConcert(eventId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('can_edit_my_concert', { p_event_id: eventId });
  if (error) throw new Error(error.message);
  return data === true;
}

// ---------------------------------------------------------------------------
// Saisie de la date « JJ / MM / AAAA »
// ---------------------------------------------------------------------------

/** Met en forme la saisie (chiffres seulement) : « 12032016 » → « 12 / 03 / 2016 ». */
export function formatDateInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join(' / ');
}

/** Date complète et valide (passée, après 1950) au format AAAA-MM-JJ, sinon null. */
export function parseDateInput(text: string, now: Date = new Date()): string | null {
  const digits = text.replace(/\D/g, '');
  if (digits.length !== 8) return null;
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const today = getParisDate(now);
  const todayIso = `${today.year}-${String(today.month).padStart(2, '0')}-${String(today.day).padStart(2, '0')}`;
  return iso >= '1950-01-01' && iso < todayIso ? iso : null;
}

/** « 2016-03-12 » → « 12 / 03 / 2016 » (préremplissage d'une correction). */
export function isoToDateInput(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day} / ${month} / ${year}`;
}
