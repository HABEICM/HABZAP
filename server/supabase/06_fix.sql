-- Fix: json_agg → jsonb_agg in the four token-guarded list functions.
create or replace function public.events_list(token text, q text default '', type text default '', level text default '', max_rows int default 300)
returns json language sql stable security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object('rows',
    (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
      select * from public.events
      where (events_list.q = '' or message ilike '%' || events_list.q || '%' or install_id ilike '%' || events_list.q || '%')
        and (events_list.type = '' or type = events_list.type)
        and (events_list.level = '' or level = events_list.level)
      order by id desc limit least(greatest(events_list.max_rows,10),1000)) x)
  ))::text::json
$$;

create or replace function public.campaigns_list(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object('rows',
    (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
      select id, name, advertiser, headline, description, click_url, banner_path, format, placement,
             priority, starts_at, ends_at, active, impressions, clicks, created_at
      from public.campaigns order by priority desc, id desc) x)
  ))::text::json
$$;

create or replace function public.banner_list(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object('rows',
    (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (select name, format, bytes, created_at from public.banner_files order by created_at desc limit 100) x)
  ))::text::json
$$;

create or replace function public.settings_get(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object('contacts',
    coalesce((select value from public.app_settings where key='contacts'), '{"telegram":"@hasimzq","email":""}'::jsonb))
  )::text::json
$$;