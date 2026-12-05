

create or replace function public.client_click(p_campaign_id bigint)
returns json language plpgsql security definer set search_path = private, public as $$
declare u text;
begin
  select click_url into u from public.campaigns where id = p_campaign_id;
  if not found then raise exception 'NO_CAMPAIGN'; end if;
  update public.campaigns set clicks = clicks + 1 where id = p_campaign_id;
  return json_build_object('ok', true, 'url', u);
end $$;