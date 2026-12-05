

create or replace function public.stats_versions(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select public.admin_verify(token) || jsonb_build_object('versions',
    (select coalesce(json_agg(x), '[]') from (select app_version v, count(*) c from public.installs group by 1 order by 2 desc) x)
  )::json
$$;