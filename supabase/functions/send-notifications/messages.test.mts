// Tests des textes des notifications (Node 22+, sans dépendance) :
//   node --test supabase/functions/send-notifications/messages.test.mts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildMessages,
  formatEventDate,
  joinNames,
  parisHour,
  type PendingNotification,
} from './messages.ts';

let next = 0;
function pending(overrides: Partial<PendingNotification>): PendingNotification {
  next += 1;
  return {
    id: `log-${next}`,
    user_id: 'user-1',
    kind: 'followed_artist',
    detail: '',
    event_id: `event-${next}`,
    event_name: 'JOSMAN - TOUR',
    starts_at: '2027-03-12T19:00:00Z', // ven. 12 mars, 20h00 à Paris (hiver)
    time_tba: false,
    headliner: 'Josman',
    venue_id: 'venue-1',
    venue_name: 'Stereolux',
    city_id: 'city-1',
    city_name: 'Nantes',
    ...overrides,
  };
}

test('dates en français, heure de Paris (hiver et été), sans heure si non annoncée', () => {
  assert.equal(formatEventDate('2027-03-12T19:00:00Z', false), 'ven. 12 mars · 20h00');
  assert.equal(formatEventDate('2027-07-03T18:30:00Z', false), 'sam. 3 juillet · 20h30');
  assert.equal(formatEventDate('2027-03-12T19:00:00Z', true), 'ven. 12 mars');
  assert.equal(formatEventDate('2026-12-01T19:30:00Z', false), 'mar. 1er décembre · 20h30');
});

test('heure de Paris : 10 h = 9 h UTC en hiver, 8 h UTC en été', () => {
  assert.equal(parisHour(new Date('2026-12-01T09:00:00Z')), 10);
  assert.equal(parisHour(new Date('2027-07-01T08:00:00Z')), 10);
  assert.equal(parisHour(new Date('2027-07-01T09:00:00Z')), 11);
});

test('listes de noms', () => {
  assert.equal(joinNames(['A']), 'A');
  assert.equal(joinNames(['A', 'B']), 'A et B');
  assert.equal(joinNames(['A', 'B', 'A', 'C']), 'A, B et C');
  assert.equal(joinNames(['A', 'B', 'C', 'D', 'E']), 'A, B, C et 2 autres');
  assert.equal(joinNames(['A', 'B', 'C', 'D']), 'A, B, C et 1 autre');
});

test('un concert d’un artiste suivi : message précis, lien vers la fiche', () => {
  const [message] = buildMessages([pending({ event_id: 'ev-42' })]);
  assert.equal(message.title, 'Josman en concert à Nantes');
  assert.equal(message.body, 'ven. 12 mars · 20h00 · Stereolux');
  assert.equal(message.url, '/concert/ev-42');
});

test('plusieurs concerts : un artiste ou plusieurs', () => {
  const [sameArtist] = buildMessages([
    pending({}),
    pending({ city_name: 'Rennes' }),
    pending({ city_name: 'Paris' }),
  ]);
  assert.equal(sameArtist.title, 'Josman annonce 3 dates');
  assert.equal(sameArtist.body, 'Nantes, Rennes et Paris');

  const [several] = buildMessages([pending({}), pending({ headliner: 'Ninho' }), pending({ headliner: 'SCH' })]);
  assert.equal(several.title, '3 nouveaux concerts de tes artistes');
  assert.equal(several.body, 'Josman, Ninho et SCH annoncent des dates.');
  assert.equal(several.ids.length, 3);
});

test('villes et salles regroupées', () => {
  const [city] = buildMessages([
    pending({ kind: 'favorite_city' }),
    pending({ kind: 'favorite_city', headliner: 'Ninho' }),
  ]);
  assert.equal(city.title, '2 nouveaux concerts à Nantes');
  assert.equal(city.url, '/concerts?city=city-1');

  const [cities] = buildMessages([
    pending({ kind: 'favorite_city' }),
    pending({ kind: 'favorite_city', city_id: 'city-2', city_name: 'Rennes' }),
    pending({ kind: 'favorite_city', city_id: 'city-2', city_name: 'Rennes' }),
  ]);
  assert.equal(cities.title, '3 nouveaux concerts dans tes villes');
  assert.equal(cities.body, 'Rennes (2) et Nantes (1)');

  const [venue] = buildMessages([pending({ kind: 'favorite_venue' })]);
  assert.equal(venue.title, 'Nouveau concert : Stereolux');
  assert.equal(venue.body, 'Josman · ven. 12 mars · 20h00');
});

test('envies : le changement le plus important l’emporte ; regroupement', () => {
  const [one] = buildMessages([
    pending({ kind: 'wishlist_change', event_id: 'ev-1', detail: 'status:on_sale' }),
    pending({ kind: 'wishlist_change', event_id: 'ev-1', detail: 'status:cancelled' }),
  ]);
  assert.equal(one.title, 'Concert annulé : Josman');
  assert.equal(one.url, '/concert/ev-1');
  assert.equal(one.ids.length, 2);

  const [many] = buildMessages([
    pending({ kind: 'wishlist_change', detail: 'status:on_sale' }),
    pending({ kind: 'wishlist_change', headliner: 'Ninho', detail: 'date:2027-04-01T19:00Z' }),
  ]);
  assert.equal(many.title, '2 changements dans ton agenda');
  assert.equal(many.body, 'Josman (billetterie ouverte) et Ninho (nouvelle date)');
  assert.equal(many.url, '/wishlist');
});

test('rappels : demain, dans une semaine, « Tu y étais ? », et regroupement', () => {
  const [tomorrow] = buildMessages([pending({ kind: 'reminder', detail: 'j1', event_id: 'ev-9' })]);
  assert.equal(tomorrow.title, 'C’est demain : Josman');
  assert.equal(tomorrow.body, 'ven. 12 mars · 20h00 · Stereolux');
  assert.equal(tomorrow.url, '/concert/ev-9');

  const [week] = buildMessages([pending({ kind: 'reminder', detail: 'j7' })]);
  assert.equal(week.title, 'Dans une semaine : Josman');

  const [confirm] = buildMessages([pending({ kind: 'reminder', detail: 'confirm' })]);
  assert.equal(confirm.title, 'Tu y étais ? Josman');
  assert.equal(confirm.url, '/wishlist');

  const [many] = buildMessages([
    pending({ kind: 'reminder', detail: 'j7', headliner: 'SCH' }),
    pending({ kind: 'reminder', detail: 'confirm', headliner: 'Ninho' }),
    pending({ kind: 'reminder', detail: 'j1' }),
  ]);
  assert.equal(many.title, '3 rappels');
  assert.equal(many.body, 'Demain : Josman · Ninho, tu y étais ? · Dans 7 jours : SCH');
  assert.equal(many.url, '/wishlist');
});

test('un message par personne et par type', () => {
  const messages = buildMessages([
    pending({}),
    pending({ kind: 'favorite_city' }),
    pending({ user_id: 'user-2' }),
  ]);
  assert.equal(messages.length, 3);
});
