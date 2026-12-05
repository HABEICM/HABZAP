-- list/stats functions must be VOLATILE because admin_verify() updates the session row.
alter function public.stats_overview(text) volatile;
alter function public.stats_activity(text, int) volatile;
alter function public.stats_versions(text) volatile;
alter function public.installs_list(text, text) volatile;
alter function public.events_list(text, text, text, text, int) volatile;
alter function public.campaigns_list(text) volatile;
alter function public.banner_list(text) volatile;
alter function public.settings_get(text) volatile;