-- Version-check centralization + human-readable install logins.
create table if not exists public.releases_cache (
  key text primary key,           -- 'habzap' | 'zapret' | 'tgws'
  payload jsonb not null,
  github_status int not null default 0,
  updated_at timestamptz default now()
);

-- permanent human-friendly login per install: HAB-XXXX (derived from install_id hash)
alter table public.installs add column if not exists hab_id text;
create unique index if not exists idx_installs_hab on public.installs (hab_id) where hab_id is not null;

create or replace function public.hab_from(install_id text)
returns text language sql immutable as $$
  select 'HAB-' || upper(substr(translate(encode(digest(install_id, 'sha256'), 'base64'), '+/=', 'AB'), 1, 4))
  from (select install_id) x
$$;