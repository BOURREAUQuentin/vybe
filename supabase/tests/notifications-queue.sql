-- Test « qui prévenir » (V1.4, étape 5) : queue_notifications et notification_batch.
-- TOUT est annulé à la fin : le dernier bloc lève volontairement une erreur qui affiche le bilan.
begin;

create temp table t_results (n serial, test text, ok boolean);
grant all on t_results to authenticated, anon;
grant all on sequence t_results_n_seq to authenticated, anon;

-- Utilisateurs fictifs :
-- A : téléphone ; suit l'artiste, aime la salle et la ville ; deux envies (W, W2)
-- B : PAS de téléphone ; suit l'artiste
-- C : téléphone ; aime la salle
-- D : téléphone ; aime la ville, mais type « villes » désactivé
-- E : téléphone ; aime la ville
insert into auth.users (id, email, aud, role) values
  ('a0000000-0000-4000-8000-00000000000a', 'notif-a@example.invalid', 'authenticated', 'authenticated'),
  ('b0000000-0000-4000-8000-00000000000b', 'notif-b@example.invalid', 'authenticated', 'authenticated'),
  ('c0000000-0000-4000-8000-00000000000c', 'notif-c@example.invalid', 'authenticated', 'authenticated'),
  ('d0000000-0000-4000-8000-00000000000d', 'notif-d@example.invalid', 'authenticated', 'authenticated'),
  ('e0000000-0000-4000-8000-00000000000e', 'notif-e@example.invalid', 'authenticated', 'authenticated');

insert into public.user_push_tokens (user_id, token, platform) values
  ('a0000000-0000-4000-8000-00000000000a', 'ExponentPushToken[test-a]', 'android'),
  ('c0000000-0000-4000-8000-00000000000c', 'ExponentPushToken[test-c]', 'android'),
  ('d0000000-0000-4000-8000-00000000000d', 'ExponentPushToken[test-d]', 'android'),
  ('e0000000-0000-4000-8000-00000000000e', 'ExponentPushToken[test-e]', 'ios');
insert into public.user_notification_settings (user_id, favorite_city)
  values ('d0000000-0000-4000-8000-00000000000d', false);

-- Catalogue de test : une ville, une salle, un artiste.
insert into public.cities (id, name) values ('10000000-0000-4000-8000-000000000001', 'Testville-Notif');
insert into public.venues (id, name, city_id, source, external_id) values
  ('20000000-0000-4000-8000-000000000001', 'Salle Test', '10000000-0000-4000-8000-000000000001', 'ticketmaster', 'TEST-NOTIF-VE');
insert into public.artists (id, name, source, external_id) values
  ('30000000-0000-4000-8000-000000000001', 'Artiste Test', 'ticketmaster', 'TEST-NOTIF-AR');

-- Concerts : E1 nouveau (à annoncer), E2 nouveau mais annulé, E_OLD ancien, W et W2 anciens (envies de A).
insert into public.events (id, name, status, venue_id, starts_at, source, external_id, created_at) values
  ('40000000-0000-4000-8000-0000000000e1', 'Nouveau concert', 'on_sale', '20000000-0000-4000-8000-000000000001',
   now() + interval '60 days', 'ticketmaster', 'TEST-NOTIF-E1', now()),
  ('40000000-0000-4000-8000-0000000000e2', 'Nouveau annulé', 'cancelled', '20000000-0000-4000-8000-000000000001',
   now() + interval '61 days', 'ticketmaster', 'TEST-NOTIF-E2', now()),
  ('40000000-0000-4000-8000-00000000000d', 'Ancien concert', 'on_sale', '20000000-0000-4000-8000-000000000001',
   now() + interval '62 days', 'ticketmaster', 'TEST-NOTIF-OLD', now() - interval '10 days'),
  ('40000000-0000-4000-8000-0000000000a1', 'Envie W', 'on_sale', '20000000-0000-4000-8000-000000000001',
   now() + interval '63 days', 'ticketmaster', 'TEST-NOTIF-W', now() - interval '10 days'),
  ('40000000-0000-4000-8000-0000000000a2', 'Envie W2', 'postponed', '20000000-0000-4000-8000-000000000001',
   now() + interval '64 days', 'ticketmaster', 'TEST-NOTIF-W2', now() - interval '10 days');
insert into public.event_artists (event_id, artist_id)
select id, '30000000-0000-4000-8000-000000000001' from public.events where external_id like 'TEST-NOTIF-%';

insert into public.user_artist_follows (user_id, artist_id) values
  ('a0000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-00000000000b', '30000000-0000-4000-8000-000000000001');
insert into public.user_venue_follows (user_id, venue_id) values
  ('a0000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-000000000001'),
  ('c0000000-0000-4000-8000-00000000000c', '20000000-0000-4000-8000-000000000001');
insert into public.user_favorite_cities (user_id, city_id) values
  ('a0000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001'),
  ('d0000000-0000-4000-8000-00000000000d', '10000000-0000-4000-8000-000000000001'),
  ('e0000000-0000-4000-8000-00000000000e', '10000000-0000-4000-8000-000000000001');
insert into public.user_events (user_id, event_id) values
  ('a0000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a1'),
  ('a0000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a2'),
  ('b0000000-0000-4000-8000-00000000000b', '40000000-0000-4000-8000-0000000000a1');

-- Changements : W passe en vente (cet import) ; W2 reporté il y a 5 jours (import précédent).
insert into public.event_changes (event_id, old_status, new_status, old_starts_at, new_starts_at, detected_at) values
  ('40000000-0000-4000-8000-0000000000a1', 'announced', 'on_sale',
   now() + interval '63 days', now() + interval '63 days', now()),
  ('40000000-0000-4000-8000-0000000000a2', 'on_sale', 'postponed',
   now() + interval '64 days', now() + interval '64 days', now() - interval '5 days');

create temp table t_out as select public.queue_notifications(now()) as result;

create temp view t_log as
select l.user_id, l.kind::text as kind, e.external_id, l.detail, l.status::text as status, l.error
from public.notification_log l join public.events e on e.id = l.event_id
where e.external_id like 'TEST-NOTIF-%';

insert into t_results (test, ok) select
  '1. A : nouveau concert de son artiste annoncé UNE fois (pas aussi pour sa salle ni sa ville)',
  (select count(*) from t_log where user_id = 'a0000000-0000-4000-8000-00000000000a'
   and external_id = 'TEST-NOTIF-E1') = 1
  and exists (select 1 from t_log where user_id = 'a0000000-0000-4000-8000-00000000000a'
              and external_id = 'TEST-NOTIF-E1' and kind = 'followed_artist');

insert into t_results (test, ok) select
  '2. Concert annulé et ancien concert jamais annoncés',
  not exists (select 1 from t_log where external_id in ('TEST-NOTIF-E2', 'TEST-NOTIF-OLD'));

insert into t_results (test, ok) select
  '3. B sans téléphone : rien',
  not exists (select 1 from t_log where user_id = 'b0000000-0000-4000-8000-00000000000b');

insert into t_results (test, ok) select
  '4. C : salle favorite',
  exists (select 1 from t_log where user_id = 'c0000000-0000-4000-8000-00000000000c'
          and kind = 'favorite_venue' and external_id = 'TEST-NOTIF-E1');

insert into t_results (test, ok) select
  '5. D : type « villes » désactivé respecté ; E : ville favorite',
  not exists (select 1 from t_log where user_id = 'd0000000-0000-4000-8000-00000000000d')
  and exists (select 1 from t_log where user_id = 'e0000000-0000-4000-8000-00000000000e'
              and kind = 'favorite_city' and external_id = 'TEST-NOTIF-E1');

insert into t_results (test, ok) select
  '6. A : envie passée en vente (cet import) ; pas le report d''un import précédent',
  exists (select 1 from t_log where user_id = 'a0000000-0000-4000-8000-00000000000a'
          and kind = 'wishlist_change' and external_id = 'TEST-NOTIF-W' and detail = 'status:on_sale')
  and not exists (select 1 from t_log where external_id = 'TEST-NOTIF-W2');

insert into t_results (test, ok) select
  '7. Compteurs renvoyés (1 artiste, 1 salle, 1 ville, 1 envie)',
  (select result = '{"followed_artist":1,"favorite_venue":1,"favorite_city":1,"wishlist_change":1}'::jsonb from t_out);

-- Relance (import relancé, même période) : aucun doublon.
insert into t_results (test, ok) select
  '8. Relance : aucune nouvelle ligne (anti-doublon)',
  public.queue_notifications(now()) = '{"followed_artist":0,"favorite_venue":0,"favorite_city":0,"wishlist_change":0}'::jsonb
  and (select count(*) from t_log) = 4;

-- Lot d'envoi : A désactive « Mes artistes » entre-temps → sa notification d'artiste est écartée.
insert into public.user_notification_settings (user_id, followed_artist)
  values ('a0000000-0000-4000-8000-00000000000a', false);
create temp table t_batch as select public.notification_batch(now()) as result;

insert into t_results (test, ok) select
  '9. Lot : type désactivé après coup → écartée (skipped), jamais envoyée',
  exists (select 1 from t_log where user_id = 'a0000000-0000-4000-8000-00000000000a'
          and kind = 'followed_artist' and status = 'skipped')
  and not exists (select 1 from t_batch, jsonb_array_elements(result -> 'notifications') n
                  where n ->> 'kind' = 'followed_artist'
                    and n ->> 'user_id' = 'a0000000-0000-4000-8000-00000000000a');

insert into t_results (test, ok) select
  '10. Lot : 3 notifications de test avec concert, salle, ville, tête d''affiche, et les jetons',
  (select count(*) from t_batch, jsonb_array_elements(result -> 'notifications') n
   where n ->> 'event_name' in ('Nouveau concert', 'Envie W')
     and n ->> 'venue_name' = 'Salle Test' and n ->> 'city_name' = 'Testville-Notif'
     and n ->> 'headliner' = 'Artiste Test') = 3
  and (select result #>> '{tokens,c0000000-0000-4000-8000-00000000000c,0}' from t_batch) = 'ExponentPushToken[test-c]'
  and (select result #> '{tokens}' ? 'b0000000-0000-4000-8000-00000000000b' from t_batch) = false;

-- Depuis l'app : aucun accès.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $$ begin
  perform public.queue_notifications(now());
  insert into t_results (test, ok) values ('11a. App : queue_notifications() refusé', false);
exception when insufficient_privilege then
  insert into t_results (test, ok) values ('11a. App : queue_notifications() refusé', true);
end $$;

do $$ begin
  perform public.notification_batch(now());
  insert into t_results (test, ok) values ('11b. App : notification_batch() refusé (jetons des autres)', false);
exception when insufficient_privilege then
  insert into t_results (test, ok) values ('11b. App : notification_batch() refusé (jetons des autres)', true);
end $$;

do $$ begin
  perform 1 from public.event_changes;
  insert into t_results (test, ok) values ('11c. App : event_changes illisible', false);
exception when insufficient_privilege then
  insert into t_results (test, ok) values ('11c. App : event_changes illisible', true);
end $$;

do $$ begin
  perform public.trigger_send_notifications(true);
  insert into t_results (test, ok) values ('11d. App : trigger_send_notifications() refusé', false);
exception when insufficient_privilege then
  insert into t_results (test, ok) values ('11d. App : trigger_send_notifications() refusé', true);
end $$;

reset role;

-- Bilan + annulation de TOUT (erreur volontaire).
do $$ begin
  raise exception E'BILAN (transaction annulée, rien n''est enregistré) : %/% réussis%',
    (select count(*) filter (where ok) from t_results),
    (select count(*) from t_results),
    coalesce(
      E'\n' || (select string_agg('✗ ÉCHEC ' || test, E'\n' order by n) from t_results where not ok),
      ' ✓ — aucun échec'
    );
end $$;
