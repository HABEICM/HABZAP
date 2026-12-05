

create or replace function private.get_secret(key text)
returns text language sql stable security definer set search_path = private, public as $$
  select value from private.app_secrets where key = get_secret.key
$$;