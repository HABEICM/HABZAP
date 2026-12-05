-- admin_verify: remove session-touch UPDATE (PostgREST runs RPCs read-only; absolute 12h TTL from login).
create or replace function public.admin_verify(token text)
returns json language plpgsql stable security definer set search_path = private, public, extensions as $$
declare parts text[]; secret text; sid text; exps bigint; payload text; sig text;
begin
  if token is null or array_length(string_to_array(token, '.'), 1) <> 3 then raise exception 'BAD_TOKEN'; end if;
  parts := string_to_array(token, '.');
  secret := private.get_secret('session_secret');
  payload := parts[1] || '.' || parts[2];
  sig := parts[3];
  if private.hmac_hex(payload, secret) <> sig then raise exception 'BAD_TOKEN'; end if;
  sid := parts[1]; exps := parts[2]::bigint;
  if to_timestamp(exps) < now() then raise exception 'SESSION_EXPIRED'; end if;
  if not exists (select 1 from private.sessions where id = sid and expires_at > now()) then raise exception 'SESSION_EXPIRED'; end if;
  return json_build_object('ok', true);
end $$;