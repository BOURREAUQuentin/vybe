-- Vybe — V1.4, étape 8 : journal des passages de send-notifications (sur le modèle de sync_runs).
-- Les réponses de pg_net sont effacées au bout de quelques heures : ce journal garde, pour chaque
-- passage, ce qui a été envoyé, écarté ou en échec. Serveur uniquement (aucun accès depuis l'app).
-- Ne contient aucune donnée personnelle (seulement des compteurs et des messages d'erreur).

create table public.notification_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  forced boolean not null default false,     -- envoi forcé à la main (hors 10 h)
  send_hour boolean not null default false,  -- passage d'envoi (10 h à Paris) ou simple relecture des suivis
  receipts_checked integer not null default 0 check (receipts_checked >= 0),
  tokens_removed integer not null default 0 check (tokens_removed >= 0),
  messages integer not null default 0 check (messages >= 0),
  sent integer not null default 0 check (sent >= 0),
  failed integer not null default 0 check (failed >= 0),
  skipped integer not null default 0 check (skipped >= 0),
  errors jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notification_runs_started_at_idx on public.notification_runs (started_at desc);

create trigger notification_runs_set_updated_at before update on public.notification_runs
  for each row execute function public.set_updated_at();

comment on table public.notification_runs is
  'Journal des passages de la fonction send-notifications (V1.4). Serveur uniquement.';

alter table public.notification_runs enable row level security;
-- Aucune règle d'accès : invisible pour l'app.
revoke all on public.notification_runs from anon, authenticated;
