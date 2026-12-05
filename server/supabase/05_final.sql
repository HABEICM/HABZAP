-- Final correct versions: ads functions + stats with jsonb casts.
create or replace function public.ads_decision(placement text default 'home_bottom')
returns json language sql stable security definer set search_path = private, public as $$
  select coalesce(
    (select jsonb_build_object('decision', to_jsonb(c) || jsonb_build_object(
      'impressionUrl', '/api/client/impression',
      'clickUrl', '/api/client/click/' || c.id
    ))::json
    from public.campaigns c
    where c.active and c.placement = ads_decision.placement
      and (c.starts_at is null or c.starts_at <= now())
      and (c.ends_at is null or c.ends_at >= now())
    order by c.priority desc, c.id desc limit 1),
    '{"decision":null}'::json)
$$;

create or replace function public.ads_manifest()
returns json language sql stable security definer set search_path = private, public as $$
  select jsonb_build_object(
    'version', extract(epoch from now())::bigint,
    'contacts', coalesce((select value from public.app_settings where key='contacts'), '{"telegram":"@hasimzq","email":""}'::jsonb),
    'campaigns', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', 'srv' || c.id, 'advertiser', c.advertiser,
        'file', case when c.banner_path = '' then null else c.banner_path end,
        'format', c.format, 'clickUrl', c.click_url, 'active', c.active,
        'priority', c.priority, 'order', c.id, 'startsAt', c.starts_at, 'endsAt', c.ends_at))
      from public.campaigns c
      where c.active and (c.starts_at is null or c.starts_at <= now()) and (c.ends_at is null or c.ends_at >= now())
    ), '[]'::jsonb)
  )::text::json
$$;

create or replace function public.stats_overview(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object(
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
  ))::text::json
$$;

create or replace function public.stats_activity(token text, days int default 14)
returns json language sql stable security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object(
    'activity', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
      select date(ts) d, count(distinct install_id) users, count(*) events
      from public.events where ts > now() - make_interval(days => least(greatest(stats_activity.days,1),90))
      group by 1 order by 1) x),
    'installs', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
      select date(first_seen) d, count(*) c from public.installs
      where first_seen > now() - make_interval(days => least(greatest(stats_activity.days,1),90))
      group by 1 order by 1) x)
  ))::text::json
$$;

create or replace function public.stats_versions(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object('versions',
    (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select app_version v, count(*) c from public.installs group by 1 order by 2 desc) x)
  ))::text::json
$$;

create or replace function public.installs_list(token text, q text default '')
returns json language sql stable security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object('rows',
    (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
      select * from public.installs
      where installs_list.q = '' or install_id ilike '%' || installs_list.q || '%' or app_version ilike '%' || installs_list.q || '%'
      order by last_seen desc limit 500) x)
  ))::text::json
$$;