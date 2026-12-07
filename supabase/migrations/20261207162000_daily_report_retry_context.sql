begin;
create or replace function public.cf_daily_report_claim() returns jsonb
language plpgsql security definer set search_path='' as $$
declare j public.cf_daily_report_jobs%rowtype;t public.cf_daily_tasks%rowtype;token uuid:=gen_random_uuid();b public.cf_daily_ai_budget%rowtype;stamp timestamptz:=clock_timestamp();
begin
 perform pg_advisory_xact_lock(61061195);
 select * into b from public.cf_daily_ai_budget where id;
 if not b.enabled then return jsonb_build_object('blocked','disabled');end if;
 if (select count(*) from public.cf_daily_ai_attempts where started_at>=date_trunc('day',stamp at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai')>=b.daily_attempt_limit
 or (select count(*) from public.cf_daily_ai_attempts where started_at>=date_trunc('month',stamp at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai')>=b.monthly_attempt_limit then return jsonb_build_object('blocked','budget');end if;
 update public.cf_daily_report_jobs set status='failed',last_code='attempt_limit' where status='processing' and lease_until<stamp and attempts>=3;
 select * into j from public.cf_daily_report_jobs where attempts<3 and ((status in ('queued','retry') and next_attempt<=stamp) or (status='processing' and lease_until<stamp)) order by day,user_id limit 1 for update skip locked;
 if not found then return null;end if;
 select * into t from public.cf_daily_tasks where user_id=j.user_id and day=j.day;
 if not public.cf_ai_reserve(token) then return jsonb_build_object('blocked','money_budget');end if;
 update public.cf_daily_report_jobs set status='processing',attempts=attempts+1,lease=token,lease_until=stamp+interval '5 minutes',source_hash=encode(sha256(convert_to(coalesce(to_jsonb(t)::text,'null'),'UTF8')),'hex') where user_id=j.user_id and day=j.day;
 insert into public.cf_daily_ai_attempts(user_id,day,lease) values(j.user_id,j.day,token);
 return jsonb_build_object('user_id',j.user_id,'day',j.day,'lease',token,'previousFailure',j.last_code,'tasks',to_jsonb(t),
 'member',(select role from public.cf_members where user_id=j.user_id),
 'mealEnergy',coalesce((select jsonb_agg(jsonb_build_object('kind',f.kind,'result',f.result,'confirmed',f.confirmed)) from public.cf_meal_feedback f where f.user_id=j.user_id and f.day=j.day and f.status='ready' and f.source_hash=md5((t.meal_entries->f.kind)::text)),'[]'::jsonb),
 'management',(select public.cf_management_report(e.answers) from public.cf_management_evidence e where e.user_id=j.user_id and e.day=j.day),
 'history',(select coalesce(jsonb_agg(jsonb_build_object('day',r.day,'measurement',r.report->'measurement','period',r.report->'period')),'[]'::jsonb) from public.cf_daily_reports r where r.user_id=j.user_id and r.day>=j.day-14 and r.day<j.day));
end $$;
commit;
