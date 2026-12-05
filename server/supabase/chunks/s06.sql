

create or replace function public.admin_change_password(token text, current_pw text, next_pw text)
returns json language plpgsql security definer set search_path = private, public as $$
declare r record; salt text; h text;
begin
  perform public.admin_verify(token);
  select * into r from private.admin_creds limit 1;
  h := encode(digest(r.username || ':' || coalesce(current_pw, '') || ':' || r.pass_salt, 'sha256'), 'hex');
  if h <> r.pass_hash then raise exception 'BAD_CREDENTIALS'; end if;
  if length(coalesce(next_pw, '')) < 12 then raise exception 'PASSWORD_TOO_SHORT'; end if;
  salt := encode(gen_random_bytes(16), 'hex');
  update private.admin_creds set pass_hash = encode(digest(r.username || ':' || next_pw || ':' || salt, 'sha256'), 'hex'),
    pass_salt = salt, updated_at = now();
  delete from private.sessions;
  return json_build_object('ok', true);
end $$;