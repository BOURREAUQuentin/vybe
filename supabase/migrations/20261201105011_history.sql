-- Vybe — V1.5, étape 3 : agenda et historique (base de données).
--
-- 1. user_contributions : qui a saisi quel concert, artiste, salle ou ville. Lisible seulement par
--    son auteur (RLS) : personne ne peut savoir qui a saisi un concert. events.created_by reste vide.
-- 2. Statuts de user_events vérifiés par la base : « J'y vais » sur un concert à venir, « J'y étais »
--    sur un concert passé.
-- 3. add_past_concert : seule porte d'entrée pour ajouter un concert passé (date, noms, limite de 30
--    nouveaux concerts par jour, réutilisation de l'existant, aucun doublon), puis ajout à l'historique.
-- 4. Recherches propres à l'historique (y compris les saisies des utilisateurs) ; la recherche du
--    catalogue, elle, les exclut (décision n° 2 de docs/v1.5.md).
-- 5. Corriger / supprimer un concert saisi tant que personne d'autre ne l'a dans son historique.
-- 6. Ménage : concert saisi que plus personne n'a, artistes, salles et villes saisis devenus inutiles
--    (suppression du compte, et chaque nuit).
-- Erreurs destinées à l'app : message « VYBE:<code> » (date, limit, artist, city, venue, shared…).

-- ---------------------------------------------------------------------------
-- Catalogue : saisies des utilisateurs
-- ---------------------------------------------------------------------------

-- Un concert saisi n'a plus d'auteur dans events (il est dans user_contributions).
alter table public.events drop constraint events_source_check;
alter table public.events add constraint events_source_check check (
  (source = 'user' and external_id is null)
  or (source <> 'user' and external_id is not null and created_by is null)
);
comment on column public.events.created_by is
  'Inutilisé depuis la V1.5 : l''auteur d''un concert saisi est dans user_contributions (lisible par lui seul).';

-- Villes saisies par un utilisateur (les villes n'ont pas de colonne « source »).
alter table public.cities add column is_user_created boolean not null default false;
comment on column public.cities.is_user_created is
  'Ville créée par la saisie d''un concert passé (V1.5) : absente des listes et de la recherche du catalogue.';

-- ---------------------------------------------------------------------------
-- 1. Contributions
-- ---------------------------------------------------------------------------

create table public.user_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  event_id uuid references public.events (id) on delete cascade,
  artist_id uuid references public.artists (id) on delete cascade,
  venue_id uuid references public.venues (id) on delete cascade,
  city_id uuid references public.cities (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_contributions_kind_check check (
    (kind = 'event' and event_id is not null and artist_id is null and venue_id is null and city_id is null)
    or (kind = 'artist' and artist_id is not null and event_id is null and venue_id is null and city_id is null)
    or (kind = 'venue' and venue_id is not null and event_id is null and artist_id is null and city_id is null)
    or (kind = 'city' and city_id is not null and event_id is null and artist_id is null and venue_id is null)
  )
);

create index user_contributions_user_id_idx on public.user_contributions (user_id, created_at);
create index user_contributions_event_id_idx on public.user_contributions (event_id);
create index user_contributions_artist_id_idx on public.user_contributions (artist_id);
create index user_contributions_venue_id_idx on public.user_contributions (venue_id);
create index user_contributions_city_id_idx on public.user_contributions (city_id);

create trigger user_contributions_set_updated_at before update on public.user_contributions
  for each row execute function public.set_updated_at();

comment on table public.user_contributions is
  'Concerts, artistes, salles et villes saisis par un utilisateur (V1.5). Lisible par son auteur seul ; effacé avec le compte.';

alter table public.user_contributions enable row level security;
create policy "Chacun voit ses propres contributions" on public.user_contributions
  for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.user_contributions from anon;
revoke insert, update, delete, truncate, references, trigger on public.user_contributions from authenticated;

-- ---------------------------------------------------------------------------
-- 2. Statuts : « J'y vais » à venir, « J'y étais » passé
-- ---------------------------------------------------------------------------

-- security definer : lit la date du concert même s'il n'est plus visible pour l'appelant.
create function public.check_user_event_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_starts_at timestamptz;
begin
  if new.status = 'wishlist' then
    return new;
  end if;
  select starts_at into v_starts_at from public.events where id = new.event_id;
  if new.status = 'going' and v_starts_at <= now() then
    raise exception 'VYBE:going_past' using errcode = '22023',
      detail = '« J''y vais » est réservé aux concerts à venir.';
  end if;
  if new.status = 'attended' and v_starts_at > now() then
    raise exception 'VYBE:attended_future' using errcode = '22023',
      detail = '« J''y étais » est réservé aux concerts passés.';
  end if;
  return new;
end;
$$;

create trigger user_events_check_status
  before insert or update of status, event_id on public.user_events
  for each row execute function public.check_user_event_status();

-- ---------------------------------------------------------------------------
-- Outils
-- ---------------------------------------------------------------------------

-- Nom saisi nettoyé (espaces en trop) ; null si vide.
create function public.clean_name(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(coalesce(value, ''), '\s+', ' ', 'g')), '');
$$;

-- Clé de comparaison d'un nom : sans casse, accents, espaces ni ponctuation (« saint etienne »
-- = « Saint-Étienne », « artiste histo test » = « Artiste-Histo Test »).
create function public.name_key(value text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select regexp_replace(public.normalize_search(value), '[^a-z0-9]+', '', 'g');
$$;

-- Ménage des saisies devenues inutiles : concert saisi que plus personne n'a, puis artistes, salles et
-- villes saisis qui ne servent plus à rien (ni concert, ni suivi, ni favori).
create function public.purge_unused_user_content()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_events integer;
  v_artists integer;
  v_venues integer;
  v_cities integer;
begin
  delete from public.events e
  where e.source = 'user'
    and not exists (select 1 from public.user_events ue where ue.event_id = e.id);
  get diagnostics v_events = row_count;

  delete from public.artists a
  where a.source = 'user'
    and not exists (select 1 from public.event_artists ea where ea.artist_id = a.id)
    and not exists (select 1 from public.user_artist_follows f where f.artist_id = a.id);
  get diagnostics v_artists = row_count;

  delete from public.venues v
  where v.source = 'user'
    and not exists (select 1 from public.events e where e.venue_id = v.id)
    and not exists (select 1 from public.user_venue_follows f where f.venue_id = v.id);
  get diagnostics v_venues = row_count;

  delete from public.cities c
  where c.is_user_created
    and not exists (select 1 from public.venues v where v.city_id = c.id)
    and not exists (select 1 from public.user_favorite_cities f where f.city_id = c.id);
  get diagnostics v_cities = row_count;

  return jsonb_build_object('events', v_events, 'artists', v_artists, 'venues', v_venues, 'cities', v_cities);
end;
$$;

revoke execute on function public.purge_unused_user_content() from public, anon, authenticated;
grant execute on function public.purge_unused_user_content() to service_role;

-- ---------------------------------------------------------------------------
-- 3. Ajout d'un concert passé
-- ---------------------------------------------------------------------------

-- Limite de nouveaux concerts saisis par jour (heure de Paris) et par compte.
create function public.past_concert_daily_limit()
returns integer
language sql
immutable
set search_path = ''
as $$ select 30 $$;

-- Artiste, ville, salle : un identifiant choisi dans l'autocomplétion, OU un nom à créer s'il
-- n'existe pas (un nom déjà connu réutilise l'existant). La salle peut manquer (concert sans salle
-- connue : seule la ville compte). Renvoie {"event_id", "created"} ; created = false si le concert
-- existait déjà (saisi par quelqu'un d'autre, ou importé) : il est simplement ajouté à l'historique.
create function public.add_past_concert(
  p_date date,
  p_artist_id uuid default null,
  p_artist_name text default null,
  p_city_id uuid default null,
  p_city_name text default null,
  p_venue_id uuid default null,
  p_venue_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_artist_name text := public.clean_name(p_artist_name);
  v_city_name text := public.clean_name(p_city_name);
  v_venue_name text := public.clean_name(p_venue_name);
  v_artist_id uuid := p_artist_id;
  v_city_id uuid := p_city_id;
  v_venue_id uuid := p_venue_id;
  v_event_id uuid;
  v_created boolean := false;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'Aucun utilisateur connecté.' using errcode = '42501';
  end if;

  -- Date : passée (avant aujourd'hui, heure de Paris), et pas avant 1950.
  if p_date is null or p_date >= v_today or p_date < date '1950-01-01' then
    raise exception 'VYBE:date' using errcode = '22023';
  end if;

  -- Artiste choisi (visible) ou nommé.
  if v_artist_id is not null then
    if not exists (select 1 from public.artists where id = v_artist_id and not is_hidden) then
      raise exception 'VYBE:artist' using errcode = '22023';
    end if;
  elsif v_artist_name is null or length(v_artist_name) > 100 then
    raise exception 'VYBE:artist' using errcode = '22023';
  else
    -- Même nom déjà connu : on le réutilise (un artiste importé passe avant une saisie).
    select id into v_artist_id from public.artists
    where not is_hidden and public.name_key(name) = public.name_key(v_artist_name)
    order by (source = 'user'), created_at
    limit 1;
  end if;

  -- Salle choisie : elle donne la ville.
  if v_venue_id is not null then
    select city_id into v_city_id from public.venues where id = v_venue_id and not is_hidden;
    if v_city_id is null then
      raise exception 'VYBE:venue' using errcode = '22023';
    end if;
  else
    -- Ville choisie ou nommée (obligatoire).
    if v_city_id is not null then
      if not exists (select 1 from public.cities where id = v_city_id) then
        raise exception 'VYBE:city' using errcode = '22023';
      end if;
    elsif v_city_name is null or length(v_city_name) > 100 then
      raise exception 'VYBE:city' using errcode = '22023';
    else
      select id into v_city_id from public.cities
      where country_code = 'FR' and public.name_key(name) = public.name_key(v_city_name)
      order by is_user_created, created_at
      limit 1;
    end if;

    -- Salle nommée (facultative) : réutilisée si elle existe déjà dans cette ville.
    if v_venue_name is not null then
      if length(v_venue_name) > 100 then
        raise exception 'VYBE:venue' using errcode = '22023';
      end if;
      if v_city_id is not null then
        select id into v_venue_id from public.venues
        where city_id = v_city_id and not is_hidden
          and public.name_key(name) = public.name_key(v_venue_name)
        order by (source = 'user'), created_at
        limit 1;
      end if;
    end if;
  end if;

  -- Deux saisies identiques au même instant : l'une attend l'autre (aucun doublon).
  perform pg_advisory_xact_lock(hashtext(
    coalesce(v_artist_id::text, public.name_key(v_artist_name)) || '|' || p_date::text || '|' ||
    coalesce(v_city_id::text, public.name_key(v_city_name))
  ));

  -- Concert déjà connu : même artiste à l'affiche, même jour (Paris), même ville.
  if v_artist_id is not null and v_city_id is not null then
    select e.id into v_event_id
    from public.events e
    join public.venues v on v.id = e.venue_id
    join public.event_artists ea on ea.event_id = e.id and ea.artist_id = v_artist_id
    where e.type = 'concert' and not e.is_hidden
      and v.city_id = v_city_id
      and (e.starts_at at time zone 'Europe/Paris')::date = p_date
    order by (e.source = 'user'), e.created_at
    limit 1;
  end if;

  if v_event_id is null then
    -- Nouveau concert : limite quotidienne.
    select count(*) into v_count from public.user_contributions
    where user_id = v_user_id and kind = 'event'
      and (created_at at time zone 'Europe/Paris')::date = v_today;
    if v_count >= public.past_concert_daily_limit() then
      raise exception 'VYBE:limit' using errcode = '22023';
    end if;

    if v_artist_id is null then
      insert into public.artists (name, source) values (v_artist_name, 'user') returning id into v_artist_id;
      insert into public.user_contributions (user_id, kind, artist_id) values (v_user_id, 'artist', v_artist_id);
    end if;
    if v_city_id is null then
      insert into public.cities (name, country_code, is_user_created)
      values (v_city_name, 'FR', true) returning id into v_city_id;
      insert into public.user_contributions (user_id, kind, city_id) values (v_user_id, 'city', v_city_id);
    end if;
    if v_venue_id is null then
      -- Salle inconnue : nommée, ou « Lieu non précisé » dans cette ville (une par ville).
      if v_venue_name is null then
        select id into v_venue_id from public.venues
        where city_id = v_city_id and source = 'user' and name = 'Lieu non précisé'
        limit 1;
      end if;
      if v_venue_id is null then
        insert into public.venues (name, city_id, source)
        values (coalesce(v_venue_name, 'Lieu non précisé'), v_city_id, 'user') returning id into v_venue_id;
        insert into public.user_contributions (user_id, kind, venue_id) values (v_user_id, 'venue', v_venue_id);
      end if;
    end if;

    insert into public.events (name, type, status, venue_id, starts_at, time_tba, source)
    values (
      (select name from public.artists where id = v_artist_id),
      'concert',
      'past',
      v_venue_id,
      (p_date + time '20:00') at time zone 'Europe/Paris', -- heure inconnue (time_tba)
      true,
      'user'
    )
    returning id into v_event_id;
    insert into public.event_artists (event_id, artist_id, role, position)
    values (v_event_id, v_artist_id, 'headliner', 0);
    insert into public.user_contributions (user_id, kind, event_id) values (v_user_id, 'event', v_event_id);
    v_created := true;
  end if;

  -- Dans l'historique de l'appelant.
  insert into public.user_events (user_id, event_id, status)
  values (v_user_id, v_event_id, 'attended')
  on conflict (user_id, event_id) do update set status = 'attended';

  return jsonb_build_object('event_id', v_event_id, 'created', v_created);
end;
$$;

revoke execute on function public.add_past_concert(date, uuid, text, uuid, text, uuid, text) from public, anon;
grant execute on function public.add_past_concert(date, uuid, text, uuid, text, uuid, text) to authenticated;

comment on function public.add_past_concert(date, uuid, text, uuid, text, uuid, text) is
  'Ajoute un concert passé à l''historique de l''appelant : réutilise l''existant, sinon le crée (limite de 30 par jour).';

-- ---------------------------------------------------------------------------
-- 5. Corriger / supprimer un concert saisi (tant que personne d'autre ne l'a)
-- ---------------------------------------------------------------------------

-- Vrai si l'appelant a saisi ce concert et que personne d'autre ne l'a dans ses concerts.
create function public.can_edit_my_concert(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1 from public.user_contributions
      where user_id = auth.uid() and kind = 'event' and event_id = p_event_id
    )
    and not exists (
      select 1 from public.user_events
      where event_id = p_event_id and user_id <> auth.uid()
    );
$$;

revoke execute on function public.can_edit_my_concert(uuid) from public, anon;
grant execute on function public.can_edit_my_concert(uuid) to authenticated;

create function public.delete_my_concert(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Aucun utilisateur connecté.' using errcode = '42501';
  end if;
  if not public.can_edit_my_concert(p_event_id) then
    raise exception 'VYBE:shared' using errcode = '42501',
      detail = 'Concert saisi par quelqu''un d''autre, ou déjà dans l''historique d''un autre compte.';
  end if;
  delete from public.events where id = p_event_id and source = 'user';
  perform public.purge_unused_user_content();
end;
$$;

-- Correction : même contrôle, puis le concert est remplacé par la nouvelle saisie (en une
-- transaction ; s'il existe déjà, l'historique pointe vers l'existant). Renvoie comme add_past_concert.
create function public.update_my_concert(
  p_event_id uuid,
  p_date date,
  p_artist_id uuid default null,
  p_artist_name text default null,
  p_city_id uuid default null,
  p_city_name text default null,
  p_venue_id uuid default null,
  p_venue_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Aucun utilisateur connecté.' using errcode = '42501';
  end if;
  if not public.can_edit_my_concert(p_event_id) then
    raise exception 'VYBE:shared' using errcode = '42501';
  end if;
  -- La correction ne compte pas comme un nouvel ajout : l'ancienne contribution part avec le concert.
  delete from public.events where id = p_event_id and source = 'user';
  v_result := public.add_past_concert(p_date, p_artist_id, p_artist_name, p_city_id, p_city_name, p_venue_id, p_venue_name);
  perform public.purge_unused_user_content();
  return v_result;
end;
$$;

revoke execute on function public.delete_my_concert(uuid) from public, anon;
revoke execute on function public.update_my_concert(uuid, date, uuid, text, uuid, text, uuid, text) from public, anon;
grant execute on function public.delete_my_concert(uuid) to authenticated;
grant execute on function public.update_my_concert(uuid, date, uuid, text, uuid, text, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Recherches de l'historique (saisies des utilisateurs comprises)
-- ---------------------------------------------------------------------------

create function public.search_history_artists(search_query text)
returns setof public.artists
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (select public.search_words(search_query) as words, public.my_followed_artist_ids() as mine)
  select a.*
  from public.artists a
  cross join q
  where cardinality(q.words) > 0
    and not exists (
      select 1 from unnest(q.words) as w
      where public.normalize_search(a.name) not like public.word_pattern(w)
    )
  order by
    (a.id = any (q.mine)) desc,
    (a.source = 'user'),
    (select count(*) from public.event_artists ea where ea.artist_id = a.id) desc,
    a.name,
    a.id;
$$;

create function public.search_history_cities(search_query text)
returns setof public.cities
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (select public.search_words(search_query) as words, public.my_favorite_city_ids() as mine)
  select c.*
  from public.cities c
  cross join q
  where cardinality(q.words) > 0
    and not exists (
      select 1 from unnest(q.words) as w
      where public.normalize_search(c.name) not like public.word_pattern(w)
    )
  order by
    (c.id = any (q.mine)) desc,
    c.is_user_created,
    (select count(*) from public.venues v where v.city_id = c.id) desc,
    c.name,
    c.id;
$$;

-- Salles d'une ville (requête vide : toutes les salles de la ville).
create function public.search_history_venues(p_city_id uuid, search_query text default '')
returns setof public.venues
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (select public.search_words(search_query) as words, public.my_favorite_venue_ids() as mine)
  select v.*
  from public.venues v
  cross join q
  where v.city_id = p_city_id
    and not exists (
      select 1 from unnest(q.words) as w
      where public.normalize_search(v.name) not like public.word_pattern(w)
    )
  order by
    (v.id = any (q.mine)) desc,
    (v.source = 'user'),
    (select count(*) from public.events e where e.venue_id = v.id) desc,
    v.name,
    v.id;
$$;

-- Concerts passés connus d'un artiste (importés ou saisis), à une date ± 1 jour et dans une ville
-- si elles sont données ; les plus récents d'abord.
create function public.search_past_concerts(
  p_artist_id uuid,
  p_date date default null,
  p_city_id uuid default null
)
returns setof public.events
language sql
stable
security invoker
set search_path = ''
as $$
  select e.*
  from public.events e
  where e.type = 'concert'
    and e.starts_at < now()
    and exists (select 1 from public.event_artists ea where ea.event_id = e.id and ea.artist_id = p_artist_id)
    and (p_date is null
         or (e.starts_at at time zone 'Europe/Paris')::date between p_date - 1 and p_date + 1)
    and (p_city_id is null
         or exists (select 1 from public.venues v where v.id = e.venue_id and v.city_id = p_city_id))
  order by e.starts_at desc, e.id;
$$;

grant execute on function public.search_history_artists(text) to anon, authenticated;
grant execute on function public.search_history_cities(text) to anon, authenticated;
grant execute on function public.search_history_venues(uuid, text) to anon, authenticated;
grant execute on function public.search_past_concerts(uuid, date, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Recherche du catalogue : sans les saisies des utilisateurs (décision n° 2)
-- ---------------------------------------------------------------------------

create or replace function public.search_artists(search_query text)
returns setof public.artists
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (select public.search_words(search_query) as words, public.my_followed_artist_ids() as mine)
  select a.*
  from public.artists a
  cross join q
  where cardinality(q.words) > 0
    and a.source <> 'user'
    and not exists (
      select 1 from unnest(q.words) as w
      where public.normalize_search(a.name) not like public.word_pattern(w)
    )
  order by
    (a.id = any (q.mine)) desc,
    (
      select count(*)
      from public.event_artists ea
      join public.events e on e.id = ea.event_id
      where ea.artist_id = a.id and e.type = 'concert' and e.withdrawn_at is null and e.starts_at >= now()
    ) desc,
    a.name,
    a.id;
$$;

create or replace function public.search_venues(search_query text)
returns setof public.venues
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select
      public.search_words(search_query) as words,
      public.my_favorite_venue_ids() as my_venues,
      public.my_favorite_city_ids() as my_cities
  )
  select v.*
  from public.venues v
  cross join q
  left join public.cities c on c.id = v.city_id
  where cardinality(q.words) > 0
    and v.source <> 'user'
    and not exists (
      select 1 from unnest(q.words) as w
      where not (
        public.normalize_search(v.name) like public.word_pattern(w)
        or public.normalize_search(c.name) like public.word_pattern(w)
      )
    )
  order by
    (v.id = any (q.my_venues)) desc,
    (v.city_id = any (q.my_cities)) desc,
    (
      select count(*) from public.events e
      where e.venue_id = v.id and e.type = 'concert' and e.withdrawn_at is null and e.starts_at >= now()
    ) desc,
    v.name,
    v.id;
$$;

create or replace function public.search_cities(search_query text)
returns setof public.cities
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (select public.search_words(search_query) as words, public.my_favorite_city_ids() as mine)
  select c.*
  from public.cities c
  cross join q
  where cardinality(q.words) > 0
    and not c.is_user_created
    and not exists (
      select 1 from unnest(q.words) as w
      where public.normalize_search(c.name) not like public.word_pattern(w)
    )
  order by
    (c.id = any (q.mine)) desc,
    (
      select count(*)
      from public.venues v
      join public.events e on e.venue_id = v.id
      where v.city_id = c.id and e.type = 'concert' and e.withdrawn_at is null and e.starts_at >= now()
    ) desc,
    c.name,
    c.id;
$$;

-- ---------------------------------------------------------------------------
-- 6. Suppression du compte : ses saisies que plus personne n'a partent avec lui ; celles que
--    d'autres ont dans leur historique restent (anonymes : sa contribution est effacée).
-- ---------------------------------------------------------------------------

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Aucun utilisateur connecté.' using errcode = '42501';
  end if;

  delete from auth.users where id = current_user_id; -- cascade : user_events, contributions…
  perform public.purge_unused_user_content();
end;
$$;

-- Chaque nuit (03:30 UTC, après l'import) : ménage des saisies devenues inutiles (concert retiré de
-- l'historique par son seul utilisateur, compte supprimé depuis le tableau de bord…).
select cron.schedule(
  'purge-unused-user-content-nightly',
  '30 3 * * *',
  $$select public.purge_unused_user_content();$$
);
