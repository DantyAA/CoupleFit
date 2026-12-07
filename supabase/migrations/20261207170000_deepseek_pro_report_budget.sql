begin;
create function public.cf_ai_settle_report_pro(p_lease uuid,p_input integer,p_output integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_input is null or p_output is null or p_input not between 0 and 1000000 or p_output not between 0 and 3500 then return; end if;
 update public.cf_ai_spend set amount=greatest(.0001,(p_input*12::numeric+p_output*35::numeric)/1000000),settled=true
 where lease=p_lease and not settled;
end $$;
revoke all on function public.cf_ai_settle_report_pro(uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.cf_ai_settle_report_pro(uuid,integer,integer) to service_role;
commit;
