// Edge Function « send-notifications » (V1.4) : envoie le récapitulatif des notifications via
// Expo Push, chaque jour à 10 h (heure de Paris).
//
// Appel : POST, en-tête « x-sync-secret » = secret SYNC_SECRET (tâche planifiée, ou à la main).
// Corps facultatif (JSON) : { "force": true (envoie quelle que soit l'heure), "dryRun": true (n'envoie rien) }.
// Chaque passage est noté dans notification_runs (étape 8).
// 1. Relit les suivis Expo des envois précédents : téléphone désinstallé → jeton supprimé.
// 2. À 10 h à Paris (ou si force) : notification_batch → un message par personne et par type →
//    Expo Push sur chaque téléphone du compte → journal mis à jour (sent / failed / skipped).
// Secrets (jamais dans le code ni dans Git) : SYNC_SECRET ; SUPABASE_URL et
// SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase.

import { createClient } from 'jsr:@supabase/supabase-js@2';

import { buildMessages, parisHour, type PendingNotification, type PushMessage } from './messages.ts';

const SEND_HOUR = 10; // heure de Paris
const EXPO_SEND_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
const EXPO_BATCH_SIZE = 100; // messages par appel (limite Expo)
const RECEIPT_DELAY_MS = 15 * 60 * 1000; // Expo conseille d'attendre ~15 min avant de lire un suivi
const ANDROID_CHANNEL_ID = 'concerts';

type ExpoTicket =
  | { status: 'ok'; id: string }
  | { status: 'error'; message: string; details?: { error?: string } };

type ExpoReceipt = { status: 'ok' } | { status: 'error'; message: string; details?: { error?: string } };

type Summary = {
  dryRun: boolean;
  receiptsChecked: number;
  tokensRemoved: number;
  sendHour: boolean;
  messages: number;
  sent: number;
  failed: number;
  skipped: number;
  errors: string[];
  preview?: PushMessage[];
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

/** Comparaison en temps constant (évite de deviner le secret à la durée de la réponse). */
function sameSecret(given: string | null, expected: string): boolean {
  if (!given || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

async function postExpo<T>(url: string, body: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN'); // facultatif (« Enhanced security » d'Expo)
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`Expo Push : HTTP ${response.status}`);
  return (await response.json()) as T;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405);

  const syncSecret = Deno.env.get('SYNC_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!syncSecret || !supabaseUrl || !serviceKey) {
    return json({ error: 'Configuration incomplète : secrets manquants' }, 500);
  }
  if (!sameSecret(request.headers.get('x-sync-secret'), syncSecret)) {
    return json({ error: 'Non autorisé' }, 401);
  }

  const options = await request.json().catch(() => ({}));
  const force = options.force === true;
  const dryRun = options.dryRun === true;
  const now = new Date();
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const summary: Summary = {
    dryRun,
    receiptsChecked: 0,
    tokensRemoved: 0,
    sendHour: force || parisHour(now) === SEND_HOUR,
    messages: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    errors: [],
  };

  // Journal du passage (sauf essai à blanc) : ligne créée maintenant, complétée à la fin.
  let runId: string | null = null;
  if (!dryRun) {
    const { data, error } = await db
      .from('notification_runs')
      .insert({ started_at: now.toISOString(), forced: force, send_hour: summary.sendHour })
      .select('id')
      .single();
    if (error) summary.errors.push(`Journal inaccessible : ${error.message}`);
    else runId = data.id;
  }

  const finish = async (result: Summary, status = 200): Promise<Response> => {
    if (runId) {
      const { error } = await db
        .from('notification_runs')
        .update({
          finished_at: new Date().toISOString(),
          receipts_checked: result.receiptsChecked,
          tokens_removed: result.tokensRemoved,
          messages: result.messages,
          sent: result.sent,
          failed: result.failed,
          skipped: result.skipped,
          errors: result.errors,
        })
        .eq('id', runId);
      if (error) result.errors.push(`Journal non mis à jour : ${error.message}`);
    }
    return json(result, status);
  };

  const removeTokens = async (tokens: string[]) => {
    if (tokens.length === 0 || dryRun) return;
    const { error, count } = await db
      .from('user_push_tokens')
      .delete({ count: 'exact' })
      .in('token', [...new Set(tokens)]);
    if (error) summary.errors.push(`Jetons non supprimés : ${error.message}`);
    else summary.tokensRemoved += count ?? 0;
  };

  // 1. Suivis des envois précédents.
  try {
    const { data: tickets, error } = await db
      .from('push_tickets')
      .select('ticket_id, token')
      .lt('created_at', new Date(now.getTime() - RECEIPT_DELAY_MS).toISOString())
      .limit(1000);
    if (error) throw new Error(error.message);
    if (tickets.length > 0) {
      const { data: receipts } = await postExpo<{ data: Record<string, ExpoReceipt> }>(EXPO_RECEIPTS_URL, {
        ids: tickets.map((t) => t.ticket_id),
      });
      const tokenOf = new Map(tickets.map((t) => [t.ticket_id, t.token]));
      const unregistered: string[] = [];
      for (const [ticketId, receipt] of Object.entries(receipts)) {
        if (receipt.status === 'error' && receipt.details?.error === 'DeviceNotRegistered') {
          unregistered.push(tokenOf.get(ticketId) ?? '');
        }
      }
      summary.receiptsChecked = Object.keys(receipts).length;
      await removeTokens(unregistered.filter(Boolean));
      // Suivis lus : plus besoin de les garder (les autres seront relus, puis purgés après 2 jours).
      if (!dryRun && summary.receiptsChecked > 0) {
        await db.from('push_tickets').delete().in('ticket_id', Object.keys(receipts));
      }
    }
  } catch (error) {
    summary.errors.push(`Suivis Expo : ${error instanceof Error ? error.message : String(error)}`);
  }

  if (!summary.sendHour) return finish(summary);

  // 2. Rappels du jour (V1.5) : J-7, J-1 et « Tu y étais ? », inscrits juste avant l'envoi.
  if (!dryRun) {
    const { error } = await db.rpc('queue_reminders', { p_now: now.toISOString() });
    if (error) summary.errors.push(`Rappels : ${error.message}`);
  }

  // 3. Lot à envoyer.
  const { data: batch, error: batchError } = await db.rpc('notification_batch', { p_now: now.toISOString() });
  if (batchError) {
    summary.errors.push(`Lot : ${batchError.message}`);
    return finish(summary, 502);
  }
  const pending = (batch?.notifications ?? []) as PendingNotification[];
  const tokensByUser = (batch?.tokens ?? {}) as Record<string, string[]>;
  const messages = buildMessages(pending);
  summary.messages = messages.length;
  if (dryRun) return json({ ...summary, preview: messages });

  // Un envoi Expo par téléphone ; on garde à quel message il correspond.
  const outgoing: { message: PushMessage; token: string }[] = [];
  const withoutPhone: PushMessage[] = [];
  for (const message of messages) {
    const tokens = tokensByUser[message.userId] ?? [];
    if (tokens.length === 0) withoutPhone.push(message);
    for (const token of tokens) outgoing.push({ message, token });
  }

  const okTickets = new Map<PushMessage, string[]>();
  const errorsOf = new Map<PushMessage, string[]>();
  const newTickets: { ticket_id: string; token: string }[] = [];
  const unregistered: string[] = [];

  for (let i = 0; i < outgoing.length; i += EXPO_BATCH_SIZE) {
    const chunk = outgoing.slice(i, i + EXPO_BATCH_SIZE);
    try {
      const { data: tickets } = await postExpo<{ data: ExpoTicket[] }>(
        EXPO_SEND_URL,
        chunk.map(({ message, token }) => ({
          to: token,
          title: message.title,
          body: message.body,
          data: { url: message.url },
          channelId: ANDROID_CHANNEL_ID,
          sound: 'default',
        })),
      );
      tickets.forEach((ticket, index) => {
        const { message, token } = chunk[index];
        if (ticket.status === 'ok') {
          okTickets.set(message, [...(okTickets.get(message) ?? []), ticket.id]);
          newTickets.push({ ticket_id: ticket.id, token });
        } else {
          errorsOf.set(message, [...(errorsOf.get(message) ?? []), ticket.details?.error ?? ticket.message]);
          if (ticket.details?.error === 'DeviceNotRegistered') unregistered.push(token);
        }
      });
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      summary.errors.push(text);
      for (const { message } of chunk) errorsOf.set(message, [...(errorsOf.get(message) ?? []), text]);
    }
  }

  if (newTickets.length > 0) {
    const { error } = await db.from('push_tickets').insert(newTickets);
    if (error) summary.errors.push(`Suivis non enregistrés : ${error.message}`);
  }
  await removeTokens(unregistered);

  // 3. Journal : envoyée si au moins un téléphone l'a reçue (côté Expo), sinon en échec.
  const sentAt = new Date().toISOString();
  const updates = [
    ...messages
      .filter((message) => !withoutPhone.includes(message))
      .map((message) => {
        const ids = okTickets.get(message) ?? [];
        const sent = ids.length > 0;
        if (sent) summary.sent += 1;
        else summary.failed += 1;
        return {
          message,
          patch: {
            status: sent ? 'sent' : 'failed',
            title: message.title,
            body: message.body,
            sent_at: sent ? sentAt : null,
            push_ticket_id: ids[0] ?? null,
            error: errorsOf.get(message)?.join(', ') ?? null,
          },
        };
      }),
    ...withoutPhone.map((message) => {
      summary.skipped += 1;
      return { message, patch: { status: 'skipped', error: 'aucun téléphone' } };
    }),
  ];
  for (const { message, patch } of updates) {
    const { error } = await db.from('notification_log').update(patch).in('id', message.ids);
    if (error) summary.errors.push(`Journal non mis à jour : ${error.message}`);
  }

  return finish(summary, summary.failed > 0 && summary.sent === 0 ? 502 : 200);
});
