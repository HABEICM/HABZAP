

create or replace function public.settings_get(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select public.admin_verify(token) || jsonb_build_object('contacts',
    coalesce((select value from public.app_settings where key='contacts'), '{"telegram":"@hasimzq","email":""}'::jsonb))::json
$$;