-- Vybe — V1.4, étape 5 : qui prévenir, et quoi envoyer (côté serveur uniquement).
--
-- 1. event_changes : chaque vrai changement (statut, date) détecté par l'import est gardé ;
--    import_ticketmaster_events l'alimente (le reste de la fonction est inchangé).
-- 2. queue_notifications(depuis) : juste après l'import, inscrit dans notification_log (en attente)
--    les concerts nouveaux pour les artistes suivis, salles et villes favorites, et les changements
--    des envies. Un concert n'est annoncé qu'une fois par personne (priorité artiste > salle > ville),
--    et jamais deux fois (unicité du journal). Seuls les comptes avec un téléphone enregistré et le
--    type activé sont concernés.
-- 3. notification_batch(maintenant) : pour l'envoi de 10 h ; écarte les notifications devenues
--    inutiles, renvoie les autres avec les infos du concert et les jetons des téléphones.
-- 4. push_tickets : identifiants de suivi Expo, relus plus tard pour supprimer les jetons des
--    téléphones désinstallés.
-- 5. Tâche planifiée « send-notifications-daily » (8 h et 9 h UTC ; la fonction n'envoie qu'à 10 h
--    à Paris, été comme hiver).
-- Tout est réservé au serveur (service_role) : l'app n'a accès à rien ici.

-- ---------------------------------------------------------------------------
-- 1. Changements des concerts
-- ---------------------------------------------------------------------------

create table public.event_changes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  old_status public.event_status,
  new_status public.event_status not null,
  old_starts_at timestamptz,
  new_starts_at timestamptz not null,
  detected_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index event_changes_detected_at_idx on public.event_changes (detected_at);
create index event_changes_event_id_idx on public.event_changes (event_id);

comment on table public.event_changes is
  'Changements de statut ou de date détectés à l''import (serveur uniquement, purgés après 30 jours).';

-- ---------------------------------------------------------------------------
-- 4. Suivi des envois Expo
-- ---------------------------------------------------------------------------

create table public.push_tickets (
  ticket_id text primary key,
  token text not null,
  created_at timestamptz not null default now()
);

create index push_tickets_created_at_idx on public.push_tickets (created_at);

comment on table public.push_tickets is
  'Identifiants de suivi Expo Push à vérifier (téléphone désinstallé → jeton supprimé). Serveur uniquement.';

-- Journal d'import : notifications inscrites après chaque import (par type).
alter table public.sync_runs add column notifications_queued jsonb;
comment on column public.sync_runs.notifications_queued is
  'Notifications inscrites après cet import, par type (V1.4).';

alter table public.event_changes enable row level security;
alter table public.push_tickets enable row level security;
-- Aucune règle d'accès : invisibles pour l'app (anon, authenticated).
revoke all on public.event_changes, public.push_tickets from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Import : alimente event_changes (fonction recréée à l'identique, plus l'insertion).
-- Les droits (service_role uniquement) sont conservés par « create or replace ».
-- ---------------------------------------------------------------------------

create or replace function public.import_ticketmaster_events(p_events jsonb, p_seen_at timestamptz default now())
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  e jsonb;
  a jsonb;
  v_city_id uuid;
  v_venue_id uuid;
  v_artist_id uuid;
  v_event_id uuid;
  v_inserted boolean;
  v_artist_ids uuid[];
  v_position smallint;
  v_created integer := 0;
  v_updated integer := 0;
  -- Suivi des vrais changements (statut ou date) d'un concert déjà connu.
  v_old_status public.event_status;
  v_old_starts_at timestamptz;
  v_changed integer := 0;
  v_samples jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_events) <> 'array' then
    raise exception 'import_ticketmaster_events : un tableau JSON est attendu' using errcode = '22023';
  end if;

  for e in select * from jsonb_array_elements(p_events) loop
    -- Ville et salle (facultatives : un événement sans salle, ou sans ville connue, reste importable).
    v_venue_id := null;
    if jsonb_typeof(e -> 'venue') = 'object'
       and e #>> '{venue,external_id}' is not null
       and e #>> '{venue,city,name}' is not null then
      insert into public.cities (name, country_code, latitude, longitude)
      values (
        e #>> '{venue,city,name}',
        coalesce(e #>> '{venue,city,country_code}', 'FR'),
        (e #>> '{venue,latitude}')::double precision,
        (e #>> '{venue,longitude}')::double precision
      )
      on conflict (name, country_code) do update
        -- Coordonnées d'une ville créée sans position : complétées dès qu'une salle en donne.
        set latitude = coalesce(public.cities.latitude, excluded.latitude),
            longitude = coalesce(public.cities.longitude, excluded.longitude)
      returning id into v_city_id;

      insert into public.venues (name, city_id, address, postal_code, latitude, longitude, url, source, external_id)
      values (
        e #>> '{venue,name}',
        v_city_id,
        e #>> '{venue,address}',
        e #>> '{venue,postal_code}',
        (e #>> '{venue,latitude}')::double precision,
        (e #>> '{venue,longitude}')::double precision,
        e #>> '{venue,url}',
        'ticketmaster',
        e #>> '{venue,external_id}'
      )
      on conflict (source, external_id) do update
        set name = excluded.name,
            city_id = excluded.city_id,
            address = coalesce(excluded.address, public.venues.address),
            postal_code = coalesce(excluded.postal_code, public.venues.postal_code),
            latitude = coalesce(excluded.latitude, public.venues.latitude),
            longitude = coalesce(excluded.longitude, public.venues.longitude),
            url = coalesce(excluded.url, public.venues.url)
      returning id into v_venue_id;
    end if;

    -- Valeurs avant l'import (aucune ligne : concert nouveau, variables à null).
    select status, starts_at into v_old_status, v_old_starts_at
    from public.events
    where source = 'ticketmaster' and external_id = e ->> 'external_id';

    -- Événement (le statut « masqué » posé à la main n'est jamais modifié par l'import).
    insert into public.events (
      name, type, status, venue_id, genre_id, starts_at, time_tba, on_sale_at, ticket_url,
      price_min, price_max, currency, image_url, source, external_id, last_seen_at
    )
    values (
      e ->> 'name',
      coalesce((e ->> 'type')::public.event_type, 'concert'),
      coalesce((e ->> 'status')::public.event_status, 'announced'),
      v_venue_id,
      public.resolve_genre('ticketmaster', e ->> 'genre', e ->> 'sub_genre'),
      (e ->> 'starts_at')::timestamptz,
      coalesce((e ->> 'time_tba')::boolean, false),
      (e ->> 'on_sale_at')::timestamptz,
      e ->> 'ticket_url',
      (e ->> 'price_min')::numeric,
      (e ->> 'price_max')::numeric,
      coalesce(e ->> 'currency', 'EUR'),
      e ->> 'image_url',
      'ticketmaster',
      e ->> 'external_id',
      p_seen_at
    )
    on conflict (source, external_id) do update
      set name = excluded.name,
          type = excluded.type,
          status = excluded.status,
          venue_id = coalesce(excluded.venue_id, public.events.venue_id),
          genre_id = coalesce(excluded.genre_id, public.events.genre_id),
          starts_at = excluded.starts_at,
          time_tba = excluded.time_tba,
          on_sale_at = excluded.on_sale_at,
          ticket_url = excluded.ticket_url,
          price_min = excluded.price_min,
          price_max = excluded.price_max,
          currency = excluded.currency,
          image_url = coalesce(excluded.image_url, public.events.image_url),
          last_seen_at = excluded.last_seen_at,
          -- Revu chez la source : il n'est plus considéré comme retiré (étape 4).
          missed_syncs = 0,
          withdrawn_at = null
    -- xmax = 0 : la ligne vient d'être insérée (sinon c'est une mise à jour).
    returning id, (xmax = 0) into v_event_id, v_inserted;

    if v_inserted then
      v_created := v_created + 1;
    else
      v_updated := v_updated + 1;
      -- Vrai changement chez la source : statut ou date (10 exemples gardés pour le journal).
      if v_old_status is distinct from coalesce((e ->> 'status')::public.event_status, 'announced')
         or v_old_starts_at is distinct from (e ->> 'starts_at')::timestamptz then
        v_changed := v_changed + 1;
        -- V1.4 : chaque changement est gardé (base des notifications « Mes envies »).
        insert into public.event_changes (event_id, old_status, new_status, old_starts_at, new_starts_at, detected_at)
        values (
          v_event_id,
          v_old_status,
          coalesce((e ->> 'status')::public.event_status, 'announced'),
          v_old_starts_at,
          (e ->> 'starts_at')::timestamptz,
          p_seen_at
        );
        if jsonb_array_length(v_samples) < 10 then
          v_samples := v_samples || jsonb_build_object(
            'external_id', e ->> 'external_id',
            'name', e ->> 'name',
            'old_status', v_old_status,
            'new_status', coalesce(e ->> 'status', 'announced'),
            'old_starts_at', v_old_starts_at,
            'new_starts_at', (e ->> 'starts_at')::timestamptz
          );
        end if;
      end if;
    end if;

    -- Artistes et line-up, dans l'ordre de l'affiche.
    v_artist_ids := '{}';
    v_position := 0;
    for a in select * from jsonb_array_elements(coalesce(e -> 'attractions', '[]'::jsonb)) loop
      insert into public.artists (name, image_url, genre_id, url, source, external_id)
      values (
        a ->> 'name',
        a ->> 'image_url',
        public.resolve_genre('ticketmaster', a ->> 'genre', a ->> 'sub_genre'),
        a ->> 'url',
        'ticketmaster',
        a ->> 'external_id'
      )
      on conflict (source, external_id) do update
        set name = excluded.name,
            image_url = coalesce(excluded.image_url, public.artists.image_url),
            genre_id = coalesce(excluded.genre_id, public.artists.genre_id),
            url = coalesce(excluded.url, public.artists.url)
      returning id into v_artist_id;

      -- Un artiste listé deux fois par la source n'est compté qu'une fois.
      if not v_artist_id = any (v_artist_ids) then
        insert into public.event_artists (event_id, artist_id, role, position)
        values (
          v_event_id,
          v_artist_id,
          case when v_position = 0 then 'headliner'::public.artist_role else 'support'::public.artist_role end,
          v_position
        )
        on conflict (event_id, artist_id) do update
          set role = excluded.role,
              position = excluded.position;
        v_artist_ids := v_artist_ids || v_artist_id;
        v_position := v_position + 1;
      end if;
    end loop;

    -- Artistes retirés de l'affiche par la source.
    delete from public.event_artists
    where event_id = v_event_id
      and not (artist_id = any (v_artist_ids));
  end loop;

  return jsonb_build_object('created', v_created, 'updated', v_updated, 'changed', v_changed, 'samples', v_samples);
end;
$$;


-- ---------------------------------------------------------------------------
-- 2. Qui prévenir
-- ---------------------------------------------------------------------------

-- Compte concerné par un type : au moins un téléphone enregistré et le type activé (sans ligne de
-- réglages, tout est activé).
create function public.wants_notification(p_user_id uuid, p_kind public.notification_kind)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (select 1 from public.user_push_tokens t where t.user_id = p_user_id)
    and coalesce((
      select case p_kind
               when 'followed_artist' then s.followed_artist
               when 'favorite_city' then s.favorite_city
               when 'favorite_venue' then s.favorite_venue
               when 'wishlist_change' then s.wishlist_change
             end
      from public.user_notification_settings s
      where s.user_id = p_user_id
    ), true);
$$;

create function public.queue_notifications(p_since timestamptz, p_now timestamptz default now())
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_artist integer;
  v_venue integer;
  v_city integer;
  v_wishlist integer;
begin
  -- Concerts nouveaux de cet import, visibles et à venir (table de travail, supprimée en fin de
  -- transaction ; recréée si la fonction est relancée dans la même transaction).
  drop table if exists pg_temp.new_events;
  create temp table new_events on commit drop as
  select e.id, e.venue_id
  from public.events e
  where e.created_at >= p_since
    and e.source = 'ticketmaster'
    and e.type = 'concert'
    and not e.is_hidden
    and e.withdrawn_at is null
    and e.status in ('announced', 'on_sale')
    and e.starts_at > p_now;

  -- Artiste suivi (priorité 1).
  insert into public.notification_log (user_id, kind, event_id)
  select distinct f.user_id, 'followed_artist'::public.notification_kind, n.id
  from new_events n
  join public.event_artists ea on ea.event_id = n.id
  join public.user_artist_follows f on f.artist_id = ea.artist_id
  where public.wants_notification(f.user_id, 'followed_artist')
  on conflict do nothing;
  get diagnostics v_artist = row_count;

  -- Salle favorite (priorité 2) : sauf concert déjà annoncé à cette personne.
  insert into public.notification_log (user_id, kind, event_id)
  select distinct f.user_id, 'favorite_venue'::public.notification_kind, n.id
  from new_events n
  join public.user_venue_follows f on f.venue_id = n.venue_id
  where public.wants_notification(f.user_id, 'favorite_venue')
    and not exists (select 1 from public.notification_log l
                    where l.user_id = f.user_id and l.event_id = n.id)
  on conflict do nothing;
  get diagnostics v_venue = row_count;

  -- Ville favorite (priorité 3).
  insert into public.notification_log (user_id, kind, event_id)
  select distinct f.user_id, 'favorite_city'::public.notification_kind, n.id
  from new_events n
  join public.venues v on v.id = n.venue_id
  join public.user_favorite_cities f on f.city_id = v.city_id
  where public.wants_notification(f.user_id, 'favorite_city')
    and not exists (select 1 from public.notification_log l
                    where l.user_id = f.user_id and l.event_id = n.id)
  on conflict do nothing;
  get diagnostics v_city = row_count;

  -- Changements des envies : billetterie ouverte, report, annulation, nouvelle date.
  insert into public.notification_log (user_id, kind, event_id, detail)
  select distinct ue.user_id, 'wishlist_change'::public.notification_kind, c.event_id, d.detail
  from public.event_changes c
  join public.user_events ue on ue.event_id = c.event_id
  cross join lateral (
    select 'status:on_sale' as detail
    where c.new_status = 'on_sale' and c.old_status = 'announced'
    union all
    select 'status:postponed' where c.new_status = 'postponed'
    union all
    select 'status:cancelled' where c.new_status = 'cancelled'
    union all
    select 'date:' || to_char(c.new_starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI"Z"')
    where c.new_starts_at is distinct from c.old_starts_at and c.new_status <> 'cancelled'
  ) d
  where c.detected_at >= p_since
    and public.wants_notification(ue.user_id, 'wishlist_change')
  on conflict do nothing;
  get diagnostics v_wishlist = row_count;

  return jsonb_build_object(
    'followed_artist', v_artist,
    'favorite_venue', v_venue,
    'favorite_city', v_city,
    'wishlist_change', v_wishlist
  );
end;
$$;

comment on function public.queue_notifications(timestamptz, timestamptz) is
  'Inscrit les notifications à envoyer après un import (serveur uniquement).';

-- ---------------------------------------------------------------------------
-- 3. Lot à envoyer
-- ---------------------------------------------------------------------------

create function public.notification_batch(p_now timestamptz default now())
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Ménage : journal, changements et suivis anciens.
  delete from public.notification_log where created_at < p_now - interval '30 days';
  delete from public.event_changes where detected_at < p_now - interval '30 days';
  delete from public.push_tickets where created_at < p_now - interval '2 days';

  -- Notifications devenues inutiles : jamais envoyées en retard, ni pour rien.
  update public.notification_log l
  set status = 'skipped',
      error = case
        when l.created_at < p_now - interval '3 days' then 'trop ancienne'
        when not public.wants_notification(l.user_id, l.kind) then 'type désactivé ou aucun téléphone'
        when l.kind = 'wishlist_change' then 'concert retiré des envies ou passé'
        else 'concert plus d''actualité'
      end
  from public.events e
  where e.id = l.event_id
    and l.status = 'pending'
    and (
      l.created_at < p_now - interval '3 days'
      or not public.wants_notification(l.user_id, l.kind)
      or (l.kind = 'wishlist_change' and (
            not exists (select 1 from public.user_events ue
                        where ue.user_id = l.user_id and ue.event_id = l.event_id)
            or e.starts_at < p_now))
      or (l.kind <> 'wishlist_change' and (
            e.status not in ('announced', 'on_sale', 'sold_out')
            or e.withdrawn_at is not null or e.is_hidden or e.starts_at < p_now))
    );

  return jsonb_build_object(
    'notifications', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id,
        'user_id', l.user_id,
        'kind', l.kind,
        'detail', l.detail,
        'event_id', e.id,
        'event_name', e.name,
        'starts_at', e.starts_at,
        'time_tba', e.time_tba,
        'headliner', (select a.name from public.event_artists ea
                      join public.artists a on a.id = ea.artist_id
                      where ea.event_id = e.id order by ea.position limit 1),
        'venue_id', v.id,
        'venue_name', v.name,
        'city_id', c.id,
        'city_name', c.name
      ) order by l.user_id, l.kind, e.starts_at)
      from public.notification_log l
      join public.events e on e.id = l.event_id
      left join public.venues v on v.id = e.venue_id
      left join public.cities c on c.id = v.city_id
      where l.status = 'pending'
    ), '[]'::jsonb),
    'tokens', coalesce((
      select jsonb_object_agg(t.user_id, t.tokens)
      from (
        select user_id, jsonb_agg(token order by updated_at desc) as tokens
        from public.user_push_tokens
        where user_id in (select user_id from public.notification_log where status = 'pending')
        group by user_id
      ) t
    ), '{}'::jsonb)
  );
end;
$$;

comment on function public.notification_batch(timestamptz) is
  'Notifications en attente à envoyer, avec les jetons des téléphones (serveur uniquement).';

revoke execute on function public.wants_notification(uuid, public.notification_kind) from public, anon, authenticated;
revoke execute on function public.queue_notifications(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.notification_batch(timestamptz) from public, anon, authenticated;
grant execute on function public.wants_notification(uuid, public.notification_kind) to service_role;
grant execute on function public.queue_notifications(timestamptz, timestamptz) to service_role;
grant execute on function public.notification_batch(timestamptz) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Envoi planifié
-- ---------------------------------------------------------------------------

-- Lance la fonction send-notifications (secrets lus dans Vault, comme l'import).
-- p_force : envoie tout de suite, quelle que soit l'heure (essai à la main).
create function public.trigger_send_notifications(p_force boolean default false)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'sync_secret';
  if v_url is null or v_secret is null then
    raise exception 'Secrets Vault manquants (project_url, sync_secret)' using errcode = 'P0002';
  end if;

  return net.http_post(
    url := v_url || '/functions/v1/send-notifications',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret', v_secret),
    body := jsonb_build_object('force', p_force),
    timeout_milliseconds := 150000
  );
end;
$$;

comment on function public.trigger_send_notifications(boolean) is
  'Lance l''envoi des notifications (secrets lus dans Vault). Tâche planifiée et usage manuel ; jamais depuis l''app.';

revoke execute on function public.trigger_send_notifications(boolean) from public, anon, authenticated;
grant execute on function public.trigger_send_notifications(boolean) to service_role;

-- 8 h et 9 h UTC : l'une des deux est 10 h à Paris (hiver : 9 h UTC ; été : 8 h UTC). L'autre ne
-- fait que relire les suivis Expo.
select cron.schedule(
  'send-notifications-daily',
  '0 8,9 * * *',
  $$select public.trigger_send_notifications(false);$$
);
