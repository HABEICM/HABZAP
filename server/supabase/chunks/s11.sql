

create or replace function public.events_list(token text, q text default '', type text default '', level text default '', max_rows int default 300)
returns json language sql stable security definer set search_path = private, public as $$
  select public.admin_verify(token) || jsonb_build_object('rows',
    (select coalesce(json_agg(to_jsonb(e)), '[]') from (
      select * from public.events
      where (events_list.q = '' or message ilike '%' || events_list.q || '%' or install_id ilike '%' || events_list.q || '%')
        and (events_list.type = '' or type = events_list.type)
        and (events_list.level = '' or level = events_list.level)
      order by id desc limit least(greatest(events_list.max_rows,10),1000)) x)
  )::json
$$;