-- Test de l'agenda et de l'historique (V1.5, étape 3). TOUT est annulé à la fin : le dernier bloc
-- lève volontairement une erreur qui affiche le bilan.
begin;

create temp table t_results (n serial, test text, ok boolean);
grant all on t_results to authenticated, anon;
grant all on sequence t_results_n_seq to authenticated, anon;

create temp table t_ids (name text primary key, id uuid);
grant all on t_ids to authenticated, anon;

-- Trois comptes fictifs.
insert into auth.users (id, email, aud, role) values
  ('a1000000-0000-4000-8000-00000000000a', 'histo-a@example.invalid', 'authenticated', 'authenticated'),
  ('b1000000-0000-4000-8000-00000000000b', 'histo-b@example.invalid', 'authenticated', 'authenticated'),
  ('c1000000-0000-4000-8000-00000000000c', 'histo-c@example.invalid', 'authenticated', 'authenticated');

-- Catalogue importé de test : un concert passé, un à venir.
insert into public.cities (id, name) values ('11000000-0000-4000-8000-000000000001', 'Testville-Histo');
insert into public.venues (id, name, city_id, source, external_id) values
  ('21000000-0000-4000-8000-000000000001', 'Salle Import Histo', '11000000-0000-4000-8000-000000000001', 'ticketmaster', 'TEST-HISTO-VE');
insert into public.artists (id, name, source, external_id) values
  ('31000000-0000-4000-8000-000000000001', 'Artiste Import Histo', 'ticketmaster', 'TEST-HISTO-AR');
insert into public.events (id, name, status, venue_id, starts_at, source, external_id) values
  ('41000000-0000-4000-8000-0000000000a1', 'Concert passé importé', 'past', '21000000-0000-4000-8000-000000000001',
   now() - interval '10 days', 'ticketmaster', 'TEST-HISTO-PAST'),
  ('41000000-0000-4000-8000-0000000000f1', 'Concert à venir importé', 'on_sale', '21000000-0000-4000-8000-000000000001',
   now() + interval '10 days', 'ticketmaster', 'TEST-HISTO-FUT');
insert into public.event_artists (event_id, artist_id)
select id, '31000000-0000-4000-8000-000000000001' from public.events where external_id like 'TEST-HISTO-%';

-- Attrape le message d'une erreur attendue (« VYBE:… ») ; vrai si c'est bien celui-là.
create function pg_temp.fails_with(statement text, expected text) returns boolean language plpgsql as $$
begin
  execute statement;
  return false;
exception when others then
  return sqlerrm = expected;
end $$;

-- ===================== A =====================
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

insert into public.user_events (event_id, status) values ('41000000-0000-4000-8000-0000000000f1', 'going');
insert into t_results (test, ok) select
  '1a. « J''y vais » sur un concert à venir : accepté',
  exists (select 1 from public.user_events where event_id = '41000000-0000-4000-8000-0000000000f1' and status = 'going');

insert into t_results (test, ok) select
  '1b. « J''y vais » sur un concert passé : refusé',
  pg_temp.fails_with($q$insert into public.user_events (event_id, status)
    values ('41000000-0000-4000-8000-0000000000a1', 'going')$q$, 'VYBE:going_past');

insert into t_results (test, ok) select
  '1c. « J''y étais » sur un concert à venir : refusé',
  pg_temp.fails_with($q$update public.user_events set status = 'attended'
    where event_id = '41000000-0000-4000-8000-0000000000f1'$q$, 'VYBE:attended_future');

insert into public.user_events (event_id, status) values ('41000000-0000-4000-8000-0000000000a1', 'attended');
insert into t_results (test, ok) select
  '1d. « J''y étais » d''un toucher sur un concert passé importé : accepté',
  exists (select 1 from public.user_events where event_id = '41000000-0000-4000-8000-0000000000a1' and status = 'attended');

-- Saisie d'un concert absent : artiste, ville et salle nouveaux.
insert into t_ids select 'shared', (public.add_past_concert(
  date '2019-05-10', p_artist_name => '  Artiste   Histo Test ', p_city_name => 'Villetest-Histo-Nouvelle',
  p_venue_name => 'Salle Histo Test') ->> 'event_id')::uuid;

insert into t_results (test, ok) select
  '2a. Saisie : concert créé (passé, heure inconnue, sans auteur visible) et dans l''historique de A',
  exists (select 1 from public.events e join t_ids t on t.id = e.id and t.name = 'shared'
          where e.source = 'user' and e.status = 'past' and e.time_tba and e.created_by is null
            and e.name = 'Artiste Histo Test')
  and exists (select 1 from public.user_events ue join t_ids t on t.id = ue.event_id and t.name = 'shared'
              where ue.status = 'attended');

insert into t_results (test, ok) select
  '2b. A voit ses 4 contributions (artiste, ville, salle, concert)',
  (select count(*) from public.user_contributions) = 4;

insert into t_results (test, ok) select
  '2c. Même saisie une 2e fois : aucun nouveau concert',
  (public.add_past_concert(date '2019-05-10', p_artist_name => 'Artiste Histo Test',
     p_city_name => 'Villetest-Histo-Nouvelle') ->> 'created')::boolean = false
  and (select count(*) from public.user_contributions where kind = 'event') = 1;

insert into t_results (test, ok) select
  '3a. Date future refusée', pg_temp.fails_with($q$select public.add_past_concert(
    (now() + interval '2 days')::date, p_artist_name => 'X', p_city_name => 'Y')$q$, 'VYBE:date');
insert into t_results (test, ok) select
  '3b. Date avant 1950 refusée', pg_temp.fails_with($q$select public.add_past_concert(
    date '1940-01-01', p_artist_name => 'X', p_city_name => 'Y')$q$, 'VYBE:date');
insert into t_results (test, ok) select
  '3c. Artiste vide refusé', pg_temp.fails_with($q$select public.add_past_concert(
    date '2015-01-01', p_artist_name => '   ', p_city_name => 'Y')$q$, 'VYBE:artist');

-- Un concert que seul A aura : corrigeable puis supprimable.
insert into t_ids select 'solo', (public.add_past_concert(
  date '2018-03-03', p_artist_name => 'Artiste Histo Test', p_city_name => 'Villetest-Histo-Nouvelle') ->> 'event_id')::uuid;
insert into t_ids select 'solo2', (public.update_my_concert(
  (select id from t_ids where name = 'solo'), date '2018-03-04',
  p_artist_name => 'Artiste Histo Test', p_city_name => 'Villetest-Histo-Nouvelle') ->> 'event_id')::uuid;
insert into t_results (test, ok) select
  '4a. Correction de son concert (seul à l''avoir) : nouvelle date, ancien concert supprimé',
  not exists (select 1 from public.events e join t_ids t on t.id = e.id and t.name = 'solo')
  and exists (select 1 from public.events e join t_ids t on t.id = e.id and t.name = 'solo2'
              where (e.starts_at at time zone 'Europe/Paris')::date = date '2018-03-04');

select public.delete_my_concert((select id from t_ids where name = 'solo2'));
insert into t_results (test, ok) select
  '4b. Suppression de son concert (seul à l''avoir)',
  not exists (select 1 from public.events e join t_ids t on t.id = e.id and t.name = 'solo2');

-- Recherches.
insert into t_results (test, ok) select
  '5a. Recherche du catalogue : saisies exclues (artiste, ville)',
  not exists (select 1 from public.search_artists('artiste histo test'))
  and not exists (select 1 from public.search_cities('villetest histo nouvelle'));
insert into t_results (test, ok) select
  '5b. Recherche de l''historique : saisies trouvées (artiste, ville, salle)',
  exists (select 1 from public.search_history_artists('artiste histo test'))
  and exists (select 1 from public.search_history_cities('villetest histo nouvelle'))
  and exists (select 1 from public.search_history_venues(
    (select id from public.cities where name = 'Villetest-Histo-Nouvelle'), 'salle histo'));
insert into t_results (test, ok) select
  '5c. Concerts passés d''un artiste à une date ± 1 jour',
  exists (select 1 from public.search_past_concerts(
    (select id from public.artists where name = 'Artiste Histo Test'), date '2019-05-11'))
  and not exists (select 1 from public.search_past_concerts(
    (select id from public.artists where name = 'Artiste Histo Test'), date '2019-05-20'));

-- ===================== B : même concert, saisi autrement =====================
select set_config('request.jwt.claims', '{"sub":"b1000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

insert into t_results (test, ok) select
  '6a. B saisit le même concert (casse, accents, sans salle) : il retrouve celui de A, rien de créé',
  (select (r ->> 'event_id')::uuid = (select id from t_ids where name = 'shared') and not (r ->> 'created')::boolean
   from (select public.add_past_concert(date '2019-05-10', p_artist_name => 'artiste HISTO test',
           p_city_name => 'villetest histo nouvelle') as r) s);

insert into t_results (test, ok) select
  '6b. B ne voit aucune contribution de A (auteur invisible)',
  (select count(*) from public.user_contributions) = 0;

-- ===================== A ne peut plus modifier le concert partagé =====================
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
insert into t_results (test, ok) select
  '7. Concert dans l''historique de B : A ne peut plus le corriger ni le supprimer',
  not public.can_edit_my_concert((select id from t_ids where name = 'shared'))
  and pg_temp.fails_with(format('select public.delete_my_concert(%L)', (select id from t_ids where name = 'shared')),
                         'VYBE:shared');

insert into t_results (test, ok) select
  '8. L''app ne peut pas écrire dans user_contributions',
  pg_temp.fails_with($q$insert into public.user_contributions (user_id, kind, city_id)
    values ('a1000000-0000-4000-8000-00000000000a', 'city', '11000000-0000-4000-8000-000000000001')$q$,
    'permission denied for table user_contributions');

-- Un concert que seul A a, pour la suppression du compte.
insert into t_ids select 'solo3', (public.add_past_concert(
  date '2017-07-07', p_artist_name => 'Artiste Histo Seul', p_city_name => 'Villetest-Histo-Nouvelle') ->> 'event_id')::uuid;

-- ===================== Visiteur =====================
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into t_results (test, ok) select
  '9. Visiteur non connecté : add_past_concert() refusé',
  pg_temp.fails_with($q$select public.add_past_concert(date '2015-01-01', p_artist_name => 'X', p_city_name => 'Y')$q$,
    'permission denied for function add_past_concert');

-- ===================== Limite : C a déjà saisi 30 concerts aujourd'hui =====================
reset role;
insert into public.user_contributions (user_id, kind, event_id)
select 'c1000000-0000-4000-8000-00000000000c', 'event', (select id from t_ids where name = 'shared')
from generate_series(1, 30);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
insert into t_results (test, ok) select
  '10a. Limite : le 31e nouveau concert du jour est refusé',
  pg_temp.fails_with($q$select public.add_past_concert(date '2016-06-06', p_artist_name => 'Artiste Limite',
    p_city_name => 'Villetest-Histo-Nouvelle')$q$, 'VYBE:limit');
insert into t_results (test, ok) select
  '10b. Limite : ajouter un concert déjà connu reste possible',
  (public.add_past_concert(date '2019-05-10', p_artist_name => 'Artiste Histo Test',
     p_city_name => 'Villetest-Histo-Nouvelle') ->> 'created')::boolean = false;

-- ===================== A supprime son compte =====================
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select public.delete_my_account();
reset role;

insert into t_results (test, ok) select
  '11a. Compte A supprimé : le concert partagé reste dans l''historique de B (anonyme)',
  exists (select 1 from public.user_events ue join t_ids t on t.id = ue.event_id and t.name = 'shared'
          where ue.user_id = 'b1000000-0000-4000-8000-00000000000b' and ue.status = 'attended')
  and not exists (select 1 from public.user_contributions where user_id = 'a1000000-0000-4000-8000-00000000000a');
insert into t_results (test, ok) select
  '11b. Compte A supprimé : son concert que personne d''autre n''avait est supprimé, avec son artiste',
  not exists (select 1 from public.events e join t_ids t on t.id = e.id and t.name = 'solo3')
  and not exists (select 1 from public.artists where name = 'Artiste Histo Seul');
insert into t_results (test, ok) select
  '11c. Compte A supprimé : le concert importé (passé) reste au catalogue',
  exists (select 1 from public.events where id = '41000000-0000-4000-8000-0000000000a1');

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
