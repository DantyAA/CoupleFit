-- Current standard settlement ceiling: (1,000,000 * 3 + 3,500 * 12) / 1,000,000 = 3.042.
-- Preserve all earlier unsettled holds. Recheck this ceiling before switching model tariffs.
create or replace function public.cf_ai_reserve(p_lease uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare stamp timestamptz:=clock_timestamp(); hold_amount constant numeric:=3.10;
begin
 perform pg_advisory_xact_lock(61073436);
 if exists(select 1 from public.cf_ai_spend where lease=p_lease) then return true;end if;
 if p_lease is null or stamp>=timestamptz '2027-01-07 00:00:00+08' or not coalesce((select enabled from public.cf_daily_ai_budget where id),false) then return false;end if;
 if (select coalesce(sum(amount),0) from public.cf_ai_spend where started_at>=date_trunc('month',stamp at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai')+hold_amount>30 then return false;end if;
 insert into public.cf_ai_spend(lease,amount) values(p_lease,hold_amount);return true;
end $$;
