

create or replace function public.client_event(p_install_id text, p_type text, p_component text default '', p_level text default 'info', p_message text default '', p_app_version text default '')
returns json language plpgsql security definer set search_path = private, public as $$
declare t boolean;
begin
  if p_install_id !~ '^[a-f0-9-]{8,64}$' then raise exception 'BAD_INSTALL_ID'; end if;
  if p_type !~ '^[a-z_.]{2,48}$' then raise exception 'BAD_TYPE'; end if;
  select telemetry_enabled into t from public.installs where install_id = p_install_id;
  if not coalesce(t, false) then return json_build_object('ok', true, 'skipped', true); end if;
  insert into public.events (install_id, type, component, level, message, app_version)
    values (p_install_id, p_type, left(p_component,32),
            case when p_level in ('info','warn','error') then p_level else 'info' end,
            left(p_message,400), left(p_app_version,32));
  return json_build_object('ok', true);
end $$;