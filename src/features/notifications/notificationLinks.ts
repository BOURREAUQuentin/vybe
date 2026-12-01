// Page à ouvrir au toucher d'une notification (V1.4, étape 6).
//
// Le serveur (send-notifications, messages.ts) met l'adresse dans data.url. L'app n'ouvre que les
// adresses de cette liste, dans l'onglet qui leur correspond ; toute autre valeur est ignorée
// (l'app s'ouvre simplement là où elle était).

import type { Href } from 'expo-router';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const CONCERT = new RegExp(`^/concert/(${UUID})$`, 'i');
const VENUE = new RegExp(`^/venue/(${UUID})$`, 'i');
const CITY_CONCERTS = new RegExp(`^/concerts\\?city=(${UUID})$`, 'i');

const LISTS: Record<string, Href> = {
  '/my-artists': '/(artists)/my-artists',
  '/wishlist': '/(agenda)/agenda', // V1.5 : les envies sont dans l'onglet Agenda
  '/favorite-cities': '/(profile)/favorite-cities',
  '/favorite-venues': '/(profile)/favorite-venues',
};

export function hrefFromNotificationUrl(url: unknown): Href | null {
  if (typeof url !== 'string') return null;

  const concert = CONCERT.exec(url);
  if (concert) return { pathname: '/(discover)/concert/[id]', params: { id: concert[1] } };

  const venue = VENUE.exec(url);
  if (venue) return { pathname: '/(discover)/venue/[id]', params: { id: venue[1] } };

  const city = CITY_CONCERTS.exec(url);
  if (city) return { pathname: '/(discover)/concerts', params: { city: city[1] } };

  return LISTS[url] ?? null;
}
