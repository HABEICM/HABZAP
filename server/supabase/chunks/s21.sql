

create or replace function public.client_impression(p_campaign_id bigint, p_install_id text)
returns json language plpgsql security definer set search_path = private, public as $$
declare recent boolean;
begin
  if p_install_id !~ '^[a-f0-9-]{8,64}$' then raise exception 'BAD_INSTALL_ID'; end if;
  if not exists (select 1 from public.campaigns where id = p_campaign_id) then raise exception 'NO_CAMPAIGN'; end if;
  select exists(select 1 from public.impressions where campaign_id = p_campaign_id and install_id = p_install_id and ts > now() - interval '1 hour') into recent;
  if recent then return json_build_object('ok', true, 'dedup', true); end if;
  insert into public.impressions (campaign_id, install_id) values (p_campaign_id, p_install_id);
  update public.campaigns set impressions = impressions + 1 where id = p_campaign_id;
  return json_build_object('ok', true);
end $$;