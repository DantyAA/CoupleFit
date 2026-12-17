-- GPT-6 Luna standard short-context estimates in RMB at the existing 7.5 conversion.
-- Invoice totals remain sourced from the provider's cost API; do not restate historical spend.
create or replace function public.cf_ai_settle_luna(p_lease uuid, p_input integer, p_output integer, p_cached integer default 0)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_cached integer;
begin
  if p_input is null or p_output is null or p_input<0 or p_input>1000000 or p_output<0 or p_output>3500 then return; end if;
  v_cached := least(p_input,greatest(0,coalesce(p_cached,0)));
  update public.cf_ai_spend
  set amount=greatest(.0001,((p_input-v_cached)*.75::numeric+v_cached*.075::numeric+p_output*3.75::numeric)/1000000), settled=true
  where lease=p_lease and not settled;
end
$$;
revoke all on function public.cf_ai_settle_luna(uuid,integer,integer,integer) from public, anon, authenticated;
grant execute on function public.cf_ai_settle_luna(uuid,integer,integer,integer) to service_role;

