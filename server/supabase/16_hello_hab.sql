-- client_hello: compute+persist hab_id server-side; return it to the client.
create or replace function public.client_hello(p_install_id text, p_app_version text default '', p_zapret_version text default '', p_tgws_version text default '', p_os_version text default '', p_telemetry boolean default true)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
declare hab text;
begin
  if p_install_id !~ '^[a-f0-9-]{8,64}$' then raise exception 'BAD_INSTALL_ID'; end if;
  hab := 'HAB-' || upper(substr(translate(encode(digest(p_install_id, 'sha256'), 'base64'), '+/=', 'AB'), 1, 4));
  insert into public.installs (install_id, hab_id, app_version, zapret_version, tgws_version, os_version, launches, telemetry_enabled)
    values (p_install_id, hab, left(p_app_version,32), left(p_zapret_version,32), left(p_tgws_version,32), left(p_os_version,64), 1, p_telemetry)
    on conflict (install_id) do update set
      hab_id = excluded.hab_id,
      app_version = excluded.app_version, zapret_version = excluded.zapret_version,
      tgws_version = excluded.tgws_version, os_version = excluded.os_version,
      last_seen = now(), launches = installs.launches + 1;
  return json_build_object('ok', true, 'hab_id', hab);
end $$;