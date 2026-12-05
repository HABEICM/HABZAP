

create or replace function public.campaign_delete(token text, cid bigint)
returns json language plpgsql security definer set search_path = private, public as $$
begin
  perform public.admin_verify(token);
  delete from public.campaigns where id = cid;
  return json_build_object('ok', true);
end $$;