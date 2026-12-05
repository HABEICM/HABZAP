

-- ---------- public client functions (anon-callable via RPC) ----------
create or replace function public.client_hello(p_install_id text, p_app_version text default '', p_zapret_version text default '', p_tgws_version text default '', p_os_version text default '', p_telemetry boolean default true)
returns json language plpgsql security definer set search_path = private, public as $$
begin
  if p_install_id !~ '^[a-f0-9-]{8,64}$' then raise exception 'BAD_INSTALL_ID'; end if;
  insert into public.installs (install_id, app_version, zapret_version, tgws_version, os_version, launches, telemetry_enabled)
    values (p_install_id, left(p_app_version,32), left(p_zapret_version,32), left(p_tgws_version,32), left(p_os_version,64), 1, p_telemetry)
    on conflict (install_id) do update set
      app_version = excluded.app_version, zapret_version = excluded.zapret_version,
      tgws_version = excluded.tgws_version, os_version = excluded.os_version,
      last_seen = now(), launches = installs.launches + 1;
  return json_build_object('ok', true);
end $$;