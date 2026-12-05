-- HABZAP Supabase schema. Applied via direct Postgres connection.
create extension if not exists pgcrypto;
create schema if not exists private;
grant usage on schema private to postgres, service_role;

-- ---------- tables ----------
create table if not exists public.installs (
  install_id text primary key,
  app_version text default '',
  zapret_version text default '',
  tgws_version text default '',
  os_version text default '',
  first_seen timestamptz default now(),
  last_seen timestamptz default now(),
  launches integer default 0,
  telemetry_enabled boolean default true
);

create table if not exists public.events (
  id bigint generated always as identity primary key,
  install_id text not null,
  ts timestamptz default now(),
  type text not null,
  component text default '',
  level text default 'info',
  message text default '',
  app_version text default ''
);
create index if not exists idx_events_ts on public.events (ts desc);
create index if not exists idx_events_type on public.events (type);
create index if not exists idx_events_install on public.events (install_id);
create index if not exists idx_installs_last on public.installs (last_seen desc);

create table if not exists public.campaigns (
  id bigint generated always as identity primary key,
  name text not null,
  advertiser text not null,
  headline text default '',
  description text default '',
  click_url text default '',
  banner_path text default '',
  format text default 'png',
  placement text default 'home_bottom',
  priority integer default 10,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean default true,
  impressions integer default 0,
  clicks integer default 0,
  created_at timestamptz default now()
);

create table if not exists public.impressions (
  id bigint generated always as identity primary key,
  campaign_id bigint not null,
  install_id text not null,
  ts timestamptz default now()
);
create index if not exists idx_imp_camp on public.impressions (campaign_id, install_id, ts desc);

create table if not exists public.banner_files (
  name text primary key,
  format text not null,
  bytes integer not null,
  data text not null, -- base64
  created_at timestamptz default now()
);

create table if not exists private.admin_creds (
  id integer primary key default 1 check (id = 1),
  username text not null,
  pass_hash text not null,
  pass_salt text not null,
  updated_at timestamptz default now()
);
create table if not exists private.app_secrets (
  key text primary key,
  value text not null
);
create table if not exists private.sessions (
  id text primary key,
  admin_id integer not null default 1,
  created_at timestamptz default now(),
  expires_at timestamptz not null
);
create index if not exists idx_sessions_exp on private.sessions (expires_at);
