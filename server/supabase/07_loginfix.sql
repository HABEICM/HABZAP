-- Fix param/column ambiguity in admin_login (plpgsql: rename to p_username/p_password).
create or replace function public.admin_login(p_username text, p_password text)
returns json language plpgsql security definer set search_path = private, public as $$
declare r record; h text; sid text; exp timestamptz; secret text; payload text;
begin
  select * into r from private.admin_creds where username = p_username limit 1;
  if r is null then perform pg_sleep(0.4); raise exception 'BAD_CREDENTIALS'; end if;
  h := encode(digest(r.username || ':' || coalesce(p_password, '') || ':' || r.pass_salt, 'sha256'), 'hex');
  if h <> r.pass_hash then perform pg_sleep(0.4); raise exception 'BAD_CREDENTIALS'; end if;
  sid := encode(gen_random_bytes(32), 'hex');
  exp := now() + interval '12 hours';
  insert into private.sessions (id, admin_id, expires_at) values (sid, r.id, exp);
  secret := private.get_secret('session_secret');
  payload := sid || '.' || floor(extract(epoch from exp))::bigint::text;
  return json_build_object('token', payload || '.' || private.hmac_hex(payload, secret), 'expires_at', exp);
end $$;

grant execute on function public.admin_login(text,text) to anon, authenticated;