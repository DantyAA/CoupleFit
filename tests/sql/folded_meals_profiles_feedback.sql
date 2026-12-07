-- Synthetic, transactional proof; never production health records.
begin;
insert into public.cf_members values('00000000-0000-4000-8000-000000000001','男方'),('00000000-0000-4000-8000-000000000002','女方');
insert into public.cf_daily_task_settings(start_day,split_day) values((now() at time zone 'Asia/Shanghai')::date,(now() at time zone 'Asia/Shanghai')::date) on conflict(id) do update set start_day=excluded.start_day,split_day=excluded.split_day;
update public.cf_daily_ai_budget set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select public.cf_pair_profile_save('女方',0,'小桃','male');
do $$begin
 if public.cf_pair_profiles()->0 is null then raise exception 'no profiles';end if;
 begin perform public.cf_pair_profile_save('女方',0,'旧版本','female');raise exception 'stale profile accepted';exception when serialization_failure then null;end;
 begin perform public.cf_pair_profile_save('男方',0,'坏头像','https://evil.invalid/a.svg');raise exception 'external avatar accepted';exception when invalid_parameter_value then null;end;
 if public.cf_pair_management_day((now() at time zone 'Asia/Shanghai')::date)->'members' is null then raise exception 'partner assessment unavailable';end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
select public.cf_pair_profile_save('女方',1,'小花','female');
reset role;
insert into public.cf_daily_tasks(user_id,day,meal_entries) values('00000000-0000-4000-8000-000000000001',(now() at time zone 'Asia/Shanghai')::date,'{"breakfast":{"photos":[],"notes":"一杯牛奶","skipped":false},"lunch":{"photos":[],"notes":"","skipped":true},"dinner":{"photos":[],"notes":"","skipped":true},"snack":{"photos":[],"notes":"下午咖啡","skipped":false}}');
do $$declare j jsonb;r jsonb;t date:=(now() at time zone 'Asia/Shanghai')::date;u uuid:='00000000-0000-4000-8000-000000000001';n integer;
begin
 perform set_config('request.jwt.claim.sub',u::text,true);
 if (clock_timestamp() at time zone 'Asia/Shanghai')::time<time '23:00' then
 perform public.cf_daily_task_save_v2(t,7,'{"breakfast":{"photos":[],"notes":"一杯牛奶","skipped":false},"lunch":{"photos":[],"notes":"","skipped":true},"dinner":{"photos":[],"notes":"","skipped":true}}',array[]::text[],'合成散步',null);
 if (select meal_entries->'snack'->>'notes' from public.cf_daily_tasks where user_id=u and day=t)<>'下午咖啡' then raise exception 'old client erased snack';end if;end if;
 j:=public.cf_meal_feedback_claim(u,t,'snack');if j->>'state'<>'claimed' then raise exception 'snack claim failed %',j;end if;
 select count(*) into n from public.cf_daily_ai_attempts;
 if public.cf_meal_feedback_claim(u,t,'snack')->>'state'<>'cached' then raise exception 'pending duplicate';end if;
 if (select count(*) from public.cf_daily_ai_attempts)<>n then raise exception 'duplicate charged';end if;
 perform public.cf_ai_settle((j->>'lease')::uuid,1000,500);
 if (select amount from public.cf_ai_spend where lease=(j->>'lease')::uuid)<>.009 then raise exception 'money settlement wrong';end if;
 perform public.cf_meal_feedback_finish(u,t,'snack',(j->>'lease')::uuid,'{"minKcal":60,"maxKcal":120,"foods":["咖啡"],"assumptions":"加奶份量待核对","advice":"按实际份量记录"}');
 perform set_config('request.jwt.claim.sub',u::text,true);
 r:=public.cf_meal_feedback_read(t);if jsonb_array_length(r->'rows')<>1 then raise exception 'feedback missing';end if;
 perform public.cf_meal_feedback_confirm(t,'snack',j->>'hash');
 update public.cf_daily_tasks set meal_entries=jsonb_set(meal_entries,'{snack,notes}','"改成两杯咖啡"') where user_id=u and day=t;
 if jsonb_array_length(public.cf_meal_feedback_read(t)->'rows')<>0 then raise exception 'stale estimate displayed';end if;
 if cardinality(public.cf_split_daily_missing(7,'{"breakfast":{"skipped":true},"lunch":{"skipped":true},"dinner":{"skipped":true}}',array['synthetic']))<>0 then raise exception 'optional snack became required';end if;
 -- ¥30 global cap with ¥4 conservative holds; prior usage is not reset.
 for n in 1..10 loop perform public.cf_ai_reserve(gen_random_uuid());end loop;
 if (select sum(amount) from public.cf_ai_spend)>30 then raise exception 'money cap exceeded';end if;
 if public.cf_ai_reserve(gen_random_uuid()) then raise exception 'budget admitted over cap';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$begin
 begin perform public.cf_pair_profiles();raise exception 'outsider read';exception when insufficient_privilege then null;end;
 begin perform public.cf_pair_profile_save('男方',0,'外人','male');raise exception 'outsider update';exception when insufficient_privilege then null;end;
 begin perform public.cf_meal_feedback_read(current_date);raise exception 'outsider feedback';exception when insufficient_privilege then null;end;
 begin perform public.cf_ai_reserve(gen_random_uuid());raise exception 'client spend reservation';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
