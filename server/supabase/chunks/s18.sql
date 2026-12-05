

create or replace function public.settings_set(token text, contacts jsonb)
returns json language plpgsql security definer set search_path = private, public as $$
begin
  perform public.admin_verify(token);
  insert into public.app_settings (key, value) values ('contacts', contacts)
    on conflict (key) do update set value = excluded.value;
  return json_build_object('ok', true);
end $$;