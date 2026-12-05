

create or replace function public.banner_list(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select public.admin_verify(token) || jsonb_build_object('rows',
    (select coalesce(json_agg(x), '[]') from (select name, format, bytes, created_at from public.banner_files order by created_at desc limit 100) x)
  )::json
$$;