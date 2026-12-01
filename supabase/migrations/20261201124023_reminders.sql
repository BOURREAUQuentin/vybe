-- Vybe — V1.5, étape 7 : rappels J-7 et J-1 des concerts « J'y vais », et « Tu y étais ? » le
-- lendemain, dans le récapitulatif de 10 h.
--
-- - user_notification_settings.reminder : nouvel interrupteur « Rappels » (activé par défaut) ;
-- - wants_notification le prend en compte ;
-- - queue_reminders(maintenant) : appelée par send-notifications juste avant l'envoi ; inscrit
--   (une seule fois grâce à l'unicité du journal) les rappels du jour, à l'heure de Paris :
--   detail = 'j7' (concert dans 7 jours), 'j1' (demain), 'confirm' (hier, toujours « j'y vais ») ;
-- - notification_batch écarte un rappel devenu inutile (plus « j'y vais », déjà répondu, annulé…).
-- Serveur uniquement (service_role).

alter table public.user_notification_settings add column reminder boolean not null default true;
comment on column public.user_notification_settings.reminder is
  'Rappels J-7 et J-1 des concerts « J''y vais », et « Tu y étais ? » le lendemain (V1.5).';

create or replace function public.wants_notification(p_user_id uuid, p_kind public.notification_kind)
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
               when 'reminder' then s.reminder
             end
      from public.user_notification_settings s
      where s.user_id = p_user_id
    ), true);
$$;

create function public.queue_reminders(p_now timestamptz default now())
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  with today as (select (p_now at time zone 'Europe/Paris')::date as d),
  inserted as (
    insert into public.notification_log (user_id, kind, event_id, detail)
    select ue.user_id, 'reminder'::public.notification_kind, e.id, x.detail
    from public.user_events ue
    join public.events e on e.id = ue.event_id
    cross join today
    cross join lateral (values ('j7', today.d + 7), ('j1', today.d + 1), ('confirm', today.d - 1)) as x (detail, day)
    where ue.status = 'going'
      and e.type = 'concert'
      and not e.is_hidden
      and e.withdrawn_at is null
      and e.status <> 'cancelled'
      and (e.starts_at at time zone 'Europe/Paris')::date = x.day
      and public.wants_notification(ue.user_id, 'reminder')
    on conflict do nothing
    returning detail
  )
  select jsonb_build_object(
    'j7', count(*) filter (where detail = 'j7'),
    'j1', count(*) filter (where detail = 'j1'),
    'confirm', count(*) filter (where detail = 'confirm')
  )
  from inserted;
$$;

comment on function public.queue_reminders(timestamptz) is
  'Inscrit les rappels J-7, J-1 et « Tu y étais ? » du jour (heure de Paris). Serveur uniquement.';

revoke execute on function public.queue_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.queue_reminders(timestamptz) to service_role;

-- Lot d'envoi : mêmes règles qu'avant, plus celles des rappels (droits conservés).
create or replace function public.notification_batch(p_now timestamptz default now())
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
        when l.kind = 'reminder' then 'plus « j''y vais », déjà répondu, ou concert annulé'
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
      -- Rappels (V1.5) : seulement si le concert est toujours « j'y vais » (sinon : retiré de
      -- l'agenda, ou « Tu y étais ? » déjà répondu), maintenu, et pas encore commencé (sauf la
      -- confirmation du lendemain).
      or (l.kind = 'reminder' and (
            not exists (select 1 from public.user_events ue
                        where ue.user_id = l.user_id and ue.event_id = l.event_id and ue.status = 'going')
            or e.status = 'cancelled' or e.withdrawn_at is not null or e.is_hidden
            or (l.detail <> 'confirm' and e.starts_at < p_now)))
      or (l.kind not in ('wishlist_change', 'reminder') and (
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
