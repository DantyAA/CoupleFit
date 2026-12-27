begin;
update cf_daily_ai_budget set enabled=true;
insert into cf_members values('00000000-0000-4000-8000-000000000001','男方');
insert into cf_daily_tasks(user_id,day,meal_entries) values('00000000-0000-4000-8000-000000000001',(now() at time zone 'Asia/Shanghai')::date,'{"breakfast":{"photos":[],"notes":"synthetic meal","skipped":false}}');
insert into cf_daily_ai_attempts(user_id,day,lease) select '00000000-0000-4000-8000-000000000001',(now() at time zone 'Asia/Shanghai')::date,gen_random_uuid() from generate_series(1,50);
do $$declare j jsonb;begin
 if (select daily_attempt_limit from cf_daily_ai_budget where id)<>200 then raise exception 'wrong day limit';end if;
 j:=cf_meal_feedback_claim('00000000-0000-4000-8000-000000000001',(now() at time zone 'Asia/Shanghai')::date,'breakfast');if j->>'state'<>'claimed' then raise exception 'old 50-call cap still active';end if;
 update cf_meal_feedback set status='failed';
end $$;
insert into cf_daily_ai_attempts(user_id,day,lease) select '00000000-0000-4000-8000-000000000001',(now() at time zone 'Asia/Shanghai')::date,gen_random_uuid() from generate_series(1,149);
do $$begin
 if cf_meal_feedback_claim('00000000-0000-4000-8000-000000000001',(now() at time zone 'Asia/Shanghai')::date,'breakfast')->>'state'<>'budget' then raise exception '200-call cap bypassed';end if;
 if has_function_privilege('authenticated','cf_meal_feedback_claim(uuid,date,text)','execute') then raise exception 'claim exposed';end if;
end $$;

-- Replay the later cap removal in the same isolated transaction.
\ir ../../supabase/migrations/20261215151138_standard_analysis_reservation.sql
\ir ../../supabase/migrations/20261215154236_usage_without_app_caps.sql
\ir ../../supabase/migrations/20261215155514_diagnostic_without_app_caps.sql
do $$declare j jsonb; token uuid;begin
 j:=cf_meal_feedback_claim('00000000-0000-4000-8000-000000000001',(now() at time zone 'Asia/Shanghai')::date,'breakfast');
 if j->>'state' is distinct from 'claimed' then raise exception 'old cap still applied';end if;
 for n in 1..12 loop
  token:=gen_random_uuid();
  if not public.cf_ai_reserve(token) then raise exception 'unexpected cap';end if;
  if (select amount from public.cf_ai_spend where lease=token) is distinct from 0 then raise exception 'unexpected charge';end if;
 end loop;
 if has_function_privilege('authenticated','cf_ai_reserve(uuid)','execute') then raise exception 'reservation exposed';end if;
end $$;
rollback;
