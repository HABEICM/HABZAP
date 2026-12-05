-- Patch: fix events_list/campaigns_list aliases, banner_list/settings_get jsonb casts.
create or replace function public.events_list(token text, q text default '', type text default '', level text default '', max_rows int default 300)
returns json language sql stable security definer set search_path = private, public as $$
  select (public.admin_verify(token))::jsonb || jsonb_build_object('rows',
    (select coalesce(json_agg(to_jsonb(x)), '[]') from (
      select * from public.events
      where (events_list.q = '' or message ilike '%' || events_list.q || '%' or install_id ilike '%' || events_list.q || '%')
        and (events_list.type = '' or type = events_list.type)
        and (events_list.level = '' or level = events_list.level)
      order by id desc limit least(greatest(events_list.max_rows,10),1000)) x)
  )::json
$$;

create or replace function public.campaigns_list(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select (public.admin_verify(token))::jsonb || jsonb_build_object('rows',
    (select coalesce(json_agg(to_jsonb(x)), '[]') from (
      select id, name, advertiser, headline, description, click_url, banner_path, format, placement,
             priority, starts_at, ends_at, active, impressions, clicks, created_at
      from public.campaigns order by priority desc, id desc) x)
  )::json
$$;

create or replace function public.banner_list(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select (public.admin_verify(token))::jsonb || jsonb_build_object('rows',
    (select coalesce(json_agg(x), '[]') from (select name, format, bytes, created_at from public.banner_files order by created_at desc limit 100) x)
  )::json
$$;

create or replace function public.settings_get(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select (public.admin_verify(token))::jsonb || jsonb_build_object('contacts',
    coalesce((select value from public.app_settings where key='contacts'), '{"telegram":"@hasimzq","email":""}'::jsonb))::json
$$;

-- policies: enable RLS + grants (fixed list that matches existing functions)
alter table public.installs enable row level security;
alter table public.events enable row level security;
alter table public.campaigns enable row level security;
alter table public.impressions enable row level security;
alter table public.banner_files enable row level security;
alter table public.app_settings enable row level security;

grant execute on function public.ads_decision(text) to anon, authenticated;
grant execute on function public.ads_manifest() to anon, authenticated;
grant execute on function public.client_hello(text,text,text,text,text,boolean) to anon, authenticated;
grant execute on function public.client_event(text,text,text,text,text,text) to anon, authenticated;
grant execute on function public.client_impression(bigint,text) to anon, authenticated;
grant execute on function public.client_click(bigint) to anon, authenticated;
grant execute on function public.admin_login(text,text) to anon, authenticated;
grant execute on function public.admin_bootstrap(text) to anon, authenticated;
grant execute on function public.admin_verify(text) to anon, authenticated;
grant execute on function public.admin_logout(text) to anon, authenticated;
grant execute on function public.admin_change_password(text,text,text) to anon, authenticated;
grant execute on function public.stats_overview(text) to anon, authenticated;
grant execute on function public.stats_activity(text,int) to anon, authenticated;
grant execute on function public.stats_versions(text) to anon, authenticated;
grant execute on function public.installs_list(text,text) to anon, authenticated;
grant execute on function public.events_list(text,text,text,text,int) to anon, authenticated;
grant execute on function public.campaigns_list(text) to anon, authenticated;
grant execute on function public.campaign_save(text,jsonb) to anon, authenticated;
grant execute on function public.campaign_delete(text,bigint) to anon, authenticated;
grant execute on function public.banner_upload(text,text,text,text) to anon, authenticated;
grant execute on function public.banner_list(text) to anon, authenticated;
grant execute on function public.settings_get(text) to anon, authenticated;
grant execute on function public.settings_set(text,jsonb) to anon, authenticated;

revoke all on public.installs, public.events, public.campaigns, public.impressions,
  public.banner_files, public.app_settings from anon;