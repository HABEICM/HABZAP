-- Clean final version: banner_base as TEXT via #>> on jsonb, explicit ::text casts.
insert into public.app_settings (key, value)
values ('banner_base', to_jsonb('https://hhqoebmchqmmjkwbvfsb.supabase.co/functions/v1/banner'::text))
on conflict (key) do update set value = excluded.value;

create or replace function public.ads_manifest()
returns json language sql stable security definer set search_path = private, public, extensions as $$
  select jsonb_build_object(
    'version', extract(epoch from now())::bigint,
    'contacts', coalesce((select value from public.app_settings where key='contacts'), '{"telegram":"@hasimzq","email":""}'::jsonb),
    'campaigns', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', 'srv' || c.id, 'advertiser', c.advertiser,
        'file', case when c.banner_path = '' then null
                     else (select (s.value #>> '{}') from public.app_settings s where s.key = 'banner_base') || c.banner_path end,
        'format', c.format, 'clickUrl', c.click_url, 'active', c.active,
        'priority', c.priority, 'order', c.id, 'startsAt', c.starts_at, 'endsAt', c.ends_at))
      from public.campaigns c
      where c.active and (c.starts_at is null or c.starts_at <= now()) and (c.ends_at is null or c.ends_at >= now())
    ), '[]'::jsonb)
  )::text::json
$$;