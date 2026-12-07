-- Disposable synthetic database only. Verify account isolation, caching, invalidation and report-only retention.
begin;
update public.cf_daily_ai_budget set enabled=true;
insert into public.cf_members values('00000000-0000-4000-8000-000000000001','男方'),('00000000-0000-4000-8000-000000000002','女方');
insert into public.cf_daily_tasks(user_id,day,activity,meal_entries) values('00000000-0000-4000-8000-000000000001',(now() at time zone 'Asia/Shanghai')::date,'合成散步30分钟','{}');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$begin
 if (public.cf_energy_read((now() at time zone 'Asia/Shanghai')::date)->>'hasSource')::boolean then raise exception 'read another account';end if;
 begin perform public.cf_energy_claim('00000000-0000-4000-8000-000000000001',current_date);raise exception 'client invoked service claim';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$begin begin perform public.cf_energy_read(current_date);raise exception 'outsider read';exception when insufficient_privilege then null;end;end $$;
reset role;
do $$declare u uuid:='00000000-0000-4000-8000-000000000001';d date:=(now() at time zone 'Asia/Shanghai')::date;j jsonb;n integer;h text;r jsonb:='{"mode":"split","naturalMin":1700,"naturalMax":1900,"exerciseMin":100,"exerciseMax":200,"totalMin":null,"totalMax":null,"evidence":"合成","advice":"休息"}';
begin
 perform set_config('request.jwt.claim.sub',u::text,true);
 if (now() at time zone 'Asia/Shanghai')::time<time '23:00' then
 j:=public.cf_energy_claim(u,d);if j->>'state'<>'claimed' then raise exception 'claim failed %',j;end if;
 select count(*) into n from public.cf_daily_ai_attempts;
 if public.cf_energy_claim(u,d)->>'state'<>'cached' then raise exception 'duplicate charge';end if;
 if (select count(*) from public.cf_daily_ai_attempts)<>n then raise exception 'duplicate billed';end if;
 perform public.cf_energy_finish(u,d,(j->>'lease')::uuid,j->>'hash',r);
 if public.cf_energy_read(d)->>'status'<>'ready' then raise exception 'not ready';end if;
 update public.cf_daily_tasks set activity='合成休息' where user_id=u and day=d;
 if public.cf_energy_read(d)->>'status'<>'stale' or public.cf_energy_read(d)->'result'<>'null'::jsonb then raise exception 'stale estimate displayed';end if;
 end if;
 h:=public.cf_energy_hash(u,d);
 insert into public.cf_daily_energy values(u,d,h,'ready',r,gen_random_uuid(),now()+interval '1 minute') on conflict(user_id,day) do update set source_hash=h,status='ready',result=r;
 insert into public.cf_daily_reports(user_id,day,report,missing,missing_meals,amount) values(u,d,'{"needsReview":true}',array[]::text[],array[]::text[],0);
 if not exists(select 1 from public.cf_daily_energy where user_id=u and day=d) then raise exception 'review deleted data';end if;
 update public.cf_daily_reports set report='{"needsReview":false}' where user_id=u and day=d;
 if exists(select 1 from public.cf_daily_energy where user_id=u and day=d) then raise exception 'raw energy left behind';end if;
 if (select report->'energyExpenditure' from public.cf_daily_reports where user_id=u and day=d) is distinct from r then raise exception 'report lost energy summary';end if;
end $$;
rollback;
