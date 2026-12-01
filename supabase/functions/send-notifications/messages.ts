// Textes des notifications (V1.4) : fonctions pures (sans Deno), testées avec Node :
//   node --test supabase/functions/send-notifications/messages.test.mts
//
// Une notification par personne et par type : un seul concert → message précis et lien vers la
// fiche ; plusieurs → regroupement (« 3 nouveaux concerts de tes artistes »).
// Les dates passent par Intl, fiable ici (Deno, Node) — contrairement à l'app sur iPhone (Hermes).

export type NotificationKind = 'followed_artist' | 'favorite_city' | 'favorite_venue' | 'wishlist_change' | 'reminder';

/** Ligne renvoyée par notification_batch. */
export type PendingNotification = {
  id: string;
  user_id: string;
  kind: NotificationKind;
  detail: string;
  event_id: string;
  event_name: string;
  starts_at: string;
  time_tba: boolean;
  headliner: string | null;
  venue_id: string | null;
  venue_name: string | null;
  city_id: string | null;
  city_name: string | null;
};

export type PushMessage = {
  userId: string;
  kind: NotificationKind;
  /** Lignes du journal couvertes par ce message. */
  ids: string[];
  title: string;
  body: string;
  /** Page à ouvrir au toucher (Expo Router). */
  url: string;
};

const TIME_ZONE = 'Europe/Paris';

const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** « sam. 12 mars · 20h00 » (heure de Paris) ; sans l'heure si elle n'est pas annoncée. */
export function formatEventDate(iso: string, timeTba: boolean): string {
  const parts = Object.fromEntries(
    dateFormat.formatToParts(new Date(iso)).map((part) => [part.type, part.value]),
  );
  // « 1er » pour le premier du mois (usage français), comme dans l'app.
  const day = `${parts.weekday} ${parts.day === '1' ? '1er' : parts.day} ${parts.month}`;
  return timeTba ? day : `${day} · ${parts.hour}h${parts.minute}`;
}

/** Heure qu'il est à Paris (0 à 23). */
export function parisHour(date: Date): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: 'numeric', hourCycle: 'h23' }).format(date),
  );
}

/** « A », « A et B », « A, B et C », « A, B, C et 2 autres ». */
export function joinNames(names: string[], max = 3): string {
  const unique = [...new Set(names)];
  if (unique.length <= 1) return unique[0] ?? '';
  if (unique.length <= max) return `${unique.slice(0, -1).join(', ')} et ${unique[unique.length - 1]}`;
  const rest = unique.length - max;
  return `${unique.slice(0, max).join(', ')} et ${rest} ${rest > 1 ? 'autres' : 'autre'}`;
}

const artistOf = (n: PendingNotification) => n.headliner ?? n.event_name;
const dateOf = (n: PendingNotification) => formatEventDate(n.starts_at, n.time_tba);
const withVenue = (text: string, n: PendingNotification) => (n.venue_name ? `${text} · ${n.venue_name}` : text);
const concertUrl = (n: PendingNotification) => `/concert/${n.event_id}`;

function newConcertsOfArtists(items: PendingNotification[]): Omit<PushMessage, 'userId' | 'kind' | 'ids'> {
  const first = items[0];
  if (items.length === 1) {
    return {
      title: first.city_name ? `${artistOf(first)} en concert à ${first.city_name}` : `${artistOf(first)} annonce un concert`,
      body: withVenue(dateOf(first), first),
      url: concertUrl(first),
    };
  }
  const artists = [...new Set(items.map(artistOf))];
  if (artists.length === 1) {
    const cities = items.map((n) => n.city_name).filter((c): c is string => c !== null);
    return {
      title: `${artists[0]} annonce ${items.length} dates`,
      body: cities.length > 0 ? joinNames(cities) : 'Découvre les nouvelles dates.',
      url: '/my-artists',
    };
  }
  return {
    title: `${items.length} nouveaux concerts de tes artistes`,
    body: `${joinNames(artists)} annoncent des dates.`,
    url: '/my-artists',
  };
}

function newConcertsInVenues(items: PendingNotification[]): Omit<PushMessage, 'userId' | 'kind' | 'ids'> {
  const first = items[0];
  if (items.length === 1) {
    return {
      title: `Nouveau concert : ${first.venue_name ?? first.event_name}`,
      body: `${artistOf(first)} · ${dateOf(first)}`,
      url: concertUrl(first),
    };
  }
  const venues = [...new Set(items.map((n) => n.venue_name ?? ''))];
  if (venues.length === 1 && first.venue_id) {
    return {
      title: `${items.length} nouveaux concerts : ${venues[0]}`,
      body: joinNames(items.map(artistOf)),
      url: `/venue/${first.venue_id}`,
    };
  }
  return {
    title: `${items.length} nouveaux concerts dans tes salles`,
    body: joinNames(venues.filter(Boolean)),
    url: '/favorite-venues',
  };
}

function newConcertsInCities(items: PendingNotification[]): Omit<PushMessage, 'userId' | 'kind' | 'ids'> {
  const first = items[0];
  if (items.length === 1) {
    return {
      title: first.city_name ? `Nouveau concert à ${first.city_name}` : 'Nouveau concert dans ta ville',
      body: `${artistOf(first)} · ${dateOf(first)}`,
      url: concertUrl(first),
    };
  }
  const counts = new Map<string, number>();
  for (const n of items) counts.set(n.city_name ?? '', (counts.get(n.city_name ?? '') ?? 0) + 1);
  if (counts.size === 1 && first.city_id) {
    return {
      title: `${items.length} nouveaux concerts à ${first.city_name}`,
      body: joinNames(items.map(artistOf)),
      url: `/concerts?city=${first.city_id}`,
    };
  }
  const byCount = [...counts.entries()].filter(([city]) => city).sort((a, b) => b[1] - a[1]);
  return {
    title: `${items.length} nouveaux concerts dans tes villes`,
    body: joinNames(byCount.map(([city, count]) => `${city} (${count})`)),
    url: '/favorite-cities',
  };
}

// Changement le plus important d'un concert (plusieurs le même jour : annulé > reporté > date > en vente).
const CHANGE_RANK = ['status:cancelled', 'status:postponed', 'date', 'status:on_sale'] as const;
type Change = (typeof CHANGE_RANK)[number];
const changeOf = (detail: string): Change => (detail.startsWith('date:') ? 'date' : (detail as Change));
const CHANGE_TITLE: Record<Change, string> = {
  'status:cancelled': 'Concert annulé',
  'status:postponed': 'Concert reporté',
  date: 'Nouvelle date',
  'status:on_sale': 'Billetterie ouverte',
};
const CHANGE_SHORT: Record<Change, string> = {
  'status:cancelled': 'annulé',
  'status:postponed': 'reporté',
  date: 'nouvelle date',
  'status:on_sale': 'billetterie ouverte',
};

function wishlistChanges(items: PendingNotification[]): Omit<PushMessage, 'userId' | 'kind' | 'ids'> {
  // Un concert = son changement le plus important.
  const byEvent = new Map<string, { n: PendingNotification; change: Change }>();
  for (const n of items) {
    const change = changeOf(n.detail);
    const current = byEvent.get(n.event_id);
    if (!current || CHANGE_RANK.indexOf(change) < CHANGE_RANK.indexOf(current.change)) {
      byEvent.set(n.event_id, { n, change });
    }
  }
  const events = [...byEvent.values()];
  if (events.length === 1) {
    const { n, change } = events[0];
    return {
      title: `${CHANGE_TITLE[change]} : ${artistOf(n)}`,
      body:
        change === 'status:postponed'
          ? withVenue('Nouvelle date à venir', n)
          : withVenue(dateOf(n), n),
      url: concertUrl(n),
    };
  }
  return {
    title: `${events.length} changements dans ton agenda`,
    body: joinNames(events.map(({ n, change }) => `${artistOf(n)} (${CHANGE_SHORT[change]})`)),
    url: '/wishlist',
  };
}

// Rappels (V1.5) : J-7, J-1 des concerts « J'y vais », et « Tu y étais ? » le lendemain.
const REMINDER_ORDER = ['j1', 'confirm', 'j7'] as const;
type Reminder = (typeof REMINDER_ORDER)[number];
const asReminder = (detail: string): Reminder => (detail === 'j7' || detail === 'confirm' ? detail : 'j1');
const reminderLine = (n: PendingNotification): string => {
  const kind = asReminder(n.detail);
  if (kind === 'confirm') return `${artistOf(n)}, tu y étais ?`;
  return `${kind === 'j1' ? 'Demain' : 'Dans 7 jours'} : ${artistOf(n)}`;
};
const MAX_REMINDER_LINES = 3;

function reminders(items: PendingNotification[]): Omit<PushMessage, 'userId' | 'kind' | 'ids'> {
  if (items.length === 1) {
    const n = items[0];
    const kind = asReminder(n.detail);
    if (kind === 'confirm') {
      return {
        title: `Tu y étais ? ${artistOf(n)}`,
        body: 'Confirme pour l’ajouter à ton historique.',
        url: '/wishlist', // Agenda : la question t'y attend (« Déjà passés »)
      };
    }
    return {
      title: `${kind === 'j1' ? 'C’est demain' : 'Dans une semaine'} : ${artistOf(n)}`,
      body: withVenue(dateOf(n), n),
      url: concertUrl(n),
    };
  }
  // Plusieurs : demain d'abord, puis les confirmations, puis dans 7 jours.
  const sorted = [...items].sort(
    (a, b) => REMINDER_ORDER.indexOf(asReminder(a.detail)) - REMINDER_ORDER.indexOf(asReminder(b.detail)),
  );
  const lines = sorted.slice(0, MAX_REMINDER_LINES).map(reminderLine);
  const rest = sorted.length - lines.length;
  return {
    title: `${items.length} rappels`,
    body: [...lines, ...(rest > 0 ? [`+ ${rest}`] : [])].join(' · '),
    url: '/wishlist',
  };
}

const BUILDERS: Record<NotificationKind, (items: PendingNotification[]) => Omit<PushMessage, 'userId' | 'kind' | 'ids'>> = {
  followed_artist: newConcertsOfArtists,
  favorite_venue: newConcertsInVenues,
  favorite_city: newConcertsInCities,
  wishlist_change: wishlistChanges,
  reminder: reminders,
};

/** Regroupe les notifications en attente : un message par personne et par type. */
export function buildMessages(pending: PendingNotification[]): PushMessage[] {
  const groups = new Map<string, PendingNotification[]>();
  for (const n of pending) {
    const key = `${n.user_id}|${n.kind}`;
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }
  return [...groups.values()].map((items) => ({
    userId: items[0].user_id,
    kind: items[0].kind,
    ids: items.map((n) => n.id),
    ...BUILDERS[items[0].kind](items),
  }));
}
