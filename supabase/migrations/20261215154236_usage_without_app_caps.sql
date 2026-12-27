-- Track usage without holding funds. Retain the operator pause switch and per-job retry rules.
create or replace function public.cf_ai_reserve(p_lease uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_lease is null or not coalesce((select enabled from public.cf_daily_ai_budget where id),false) then return false;end if;
 insert into public.cf_ai_spend(lease,amount) values(p_lease,0) on conflict(lease) do nothing;
 return true;
end $$;
-- Preserve the live claims' source hashing, locks and ownership checks.
do $$
declare fn regprocedure; body text; updated text;
begin
 foreach fn in array array['public.cf_energy_claim(uuid,date)'::regprocedure,'public.cf_meal_feedback_claim(uuid,date,text)'::regprocedure,'public.cf_daily_report_claim()'::regprocedure] loop
  body:=pg_get_functiondef(fn);
  updated:=regexp_replace(body,' if \(select count\(\*\) from public.cf_daily_ai_attempts where started_at>=date_trunc\(''day''[^;]+;end if;', '', 'g');
  updated:=regexp_replace(updated,' if \(select count\(\*\) from public.cf_daily_ai_attempts [^;]+ or not public.cf_ai_reserve\(token\)', ' if not public.cf_ai_reserve(token)', 'g');
  if updated=body or updated like '%daily_attempt_limit%' or updated not like '%cf_ai_reserve(token)%' then raise exception 'Review claim definition %',fn;end if;
  updated:=replace(updated,'p_day is distinct from stamp::date or stamp::time>=time ''23:00''','p_day is null or p_day not between stamp::date-1 and stamp::date');
  updated:=replace(updated,'p_day is distinct from (stamp at time zone ''Asia/Shanghai'')::date or p_kind','p_day is null or p_day not between (stamp at time zone ''Asia/Shanghai'')::date-1 and (stamp at time zone ''Asia/Shanghai'')::date or p_kind');
  execute updated;
 end loop;
end $$;
