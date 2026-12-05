

create or replace function public.admin_verify(token text)
returns json language plpgsql security definer set search_path = private, public as $$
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
  update private.sessions set expires_at = now() + interval '12 hours' where id = sid;
  return json_build_object('ok', true);
end $$;