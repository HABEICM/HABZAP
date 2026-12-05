

create or replace function public.stats_activity(token text, days int default 14)
returns json language sql stable security definer set search_path = private, public as $$
  select public.admin_verify(token) || jsonb_build_object(
    'activity', (select coalesce(json_agg(x), '[]') from (
      select date(ts) d, count(distinct install_id) users, count(*) events
      from public.events where ts > now() - make_interval(days => least(greatest(stats_activity.days,1),90))
      group by 1 order by 1) x),
    'installs', (select coalesce(json_agg(x), '[]') from (
      select date(first_seen) d, count(*) c from public.installs
      where first_seen > now() - make_interval(days => least(greatest(stats_activity.days,1),90))
      group by 1 order by 1) x)
  )::json
$$;