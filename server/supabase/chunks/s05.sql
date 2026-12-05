

create or replace function public.admin_logout(token text)
returns json language plpgsql security definer set search_path = private, public as $$
declare parts text[]; secret text;
begin
  parts := string_to_array(coalesce(token, ''), '.');
  if array_length(parts, 1) = 3 then
    secret := private.get_secret('session_secret');
    if private.hmac_hex(parts[1] || '.' || parts[2], secret) = parts[3] then
      delete from private.sessions where id = parts[1];
    end if;
  end if;
  return json_build_object('ok', true);
end $$;