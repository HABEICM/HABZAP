

create or replace function public.installs_list(token text, q text default '')
returns json language sql stable security definer set search_path = private, public as $$
  select public.admin_verify(token) || jsonb_build_object('rows',
    (select coalesce(json_agg(to_jsonb(i)), '[]') from (
      select * from public.installs
      where q = '' or install_id ilike '%' || installs_list.q || '%' or app_version ilike '%' || installs_list.q || '%'
      order by last_seen desc limit 500) x)
  )::json
$$;