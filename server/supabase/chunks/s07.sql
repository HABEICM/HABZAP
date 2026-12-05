

-- ---------- admin data (token-guarded) ----------
create or replace function public.stats_overview(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select public.admin_verify(token) || jsonb_build_object(
    'installs', (select count(*) from public.installs),
    'active24h', (select count(*) from public.installs where last_seen > now() - interval '1 day'),
    'active7d', (select count(*) from public.installs where last_seen > now() - interval '7 days'),
    'active30d', (select count(*) from public.installs where last_seen > now() - interval '30 days'),
    'launches', (select coalesce(sum(launches),0) from public.installs),
    'errors24h', (select count(*) from public.events where level='error' and ts > now() - interval '1 day'),
    'campaignsActive', (select count(*) from public.campaigns where active),
    'campaignsTotal', (select count(*) from public.campaigns),
    'impressions', (select coalesce(sum(impressions),0) from public.campaigns),
    'clicks', (select coalesce(sum(clicks),0) from public.campaigns),
    'latestAppVersion', (select app_version from public.installs order by first_seen desc limit 1)
  )::json
$$;