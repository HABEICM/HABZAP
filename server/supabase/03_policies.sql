-- HABZAP RLS + grants. Public data is readable ONLY through SECURITY DEFINER functions;
-- anon can call specific RPCs and insert telemetry (validated server-side by functions).
alter table public.installs enable row level security;
alter table public.events enable row level security;
alter table public.campaigns enable row level security;
alter table public.impressions enable row level security;
alter table public.banner_files enable row level security;
alter table public.app_settings enable row level security;

-- no direct anon policies (deny-by-default): all reads go through functions.
-- service_role bypasses RLS (standard Supabase).

-- grants: functions
grant execute on function public.ads_decision(text) to anon, authenticated;
grant execute on function public.ads_manifest() to anon, authenticated;
grant execute on function public.client_hello(text,text,text,text,text,boolean) to anon, authenticated;
grant execute on function public.client_event(text,text,text,text,text,text) to anon, authenticated;
grant execute on function public.client_impression(bigint,text) to anon, authenticated;
grant execute on function public.client_click(bigint) to anon, authenticated;
grant execute on function public.admin_login(text,text) to anon, authenticated;
grant execute on function public.admin_bootstrap(text) to anon, authenticated;
grant execute on function public.admin_verify(text), public.admin_logout(text),
  public.admin_change_password(text,text,text), public.stats_overview(text), public.stats_activity(text,int),
  public.stats_versions(text), public.installs_list(text,text), public.events_list(text,text,text,text,int),
  public.campaigns_list(text), public.campaign_save(text,jsonb), public.campaign_delete(text,bigint),
  public.banner_upload(text,text,text,text), public.banner_list(text),
  public.settings_get(text), public.settings_set(text,jsonb)
  to anon, authenticated;

revoke all on public.installs, public.events, public.campaigns, public.impressions,
  public.banner_files, public.app_settings from anon;