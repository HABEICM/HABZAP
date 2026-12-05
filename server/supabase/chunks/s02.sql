

-- ---------- bootstrap: called once with the OWNER password ----------
create or replace function public.admin_bootstrap(password text)
returns text language plpgsql security definer set search_path = private, public as $$
declare u text := 'HABEICM'; salt text; secret text;
begin
  if length(coalesce(password, '')) < 32 then raise exception 'PASSWORD_TOO_SHORT'; end if;
  if exists (select 1 from private.admin_creds) then raise exception 'ALREADY_BOOTSTRAPPED'; end if;
  salt := encode(gen_random_bytes(16), 'hex');
  insert into private.admin_creds (username, pass_hash, pass_salt)
    values (u, encode(digest(u || ':' || password || ':' || salt, 'sha256'), 'hex'), salt);
  secret := encode(gen_random_bytes(48), 'hex');
  insert into private.app_secrets (key, value) values ('session_secret', secret)
    on conflict (key) do update set value = excluded.value;
  insert into public.app_settings (key, value) values ('contacts', '{"telegram":"@hasimzq","email":""}'::jsonb)
    on conflict (key) do nothing;
  return 'bootstrapped';
end $$;