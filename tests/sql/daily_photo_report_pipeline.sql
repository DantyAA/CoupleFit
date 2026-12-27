-- Disposable database only; no real health records or production keys.
begin;
insert into public.cf_members values('00000000-0000-4000-8000-000000000001','男方'),('00000000-0000-4000-8000-000000000002','女方');
insert into public.cf_daily_task_settings(start_day,split_day) values((now() at time zone 'Asia/Shanghai')::date-1,(now() at time zone 'Asia/Shanghai')::date-1) on conflict(id) do update set start_day=excluded.start_day,split_day=excluded.split_day;
insert into public.cf_daily_tasks(user_id,day,sleep,meal_entries,weight_photos) values
('00000000-0000-4000-8000-000000000001',(now() at time zone 'Asia/Shanghai')::date-1,7,'{"breakfast":{"skipped":true,"notes":"","photos":[]},"lunch":{"skipped":true,"notes":"","photos":[]},"dinner":{"skipped":true,"notes":"","photos":[]}}',array['00000000-0000-4000-8000-000000000001/'||((now() at time zone 'Asia/Shanghai')::date-1)::text||'/weight/synthetic']);
insert into storage.objects(bucket_id,name) select 'cf-meal-photos',unnest(weight_photos) from public.cf_daily_tasks;
update public.cf_daily_ai_budget set enabled=true,daily_attempt_limit=4,monthly_attempt_limit=40;
select public.cf_daily_report_enqueue();
do $$declare j jsonb;month date:=date_trunc('month',now() at time zone 'Asia/Shanghai')::date;before_summary jsonb;after_summary jsonb;
begin
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 before_summary:=public.cf_daily_task_read(month)->'summaries';
 j:=public.cf_daily_report_claim();
 if j->>'user_id'<>'00000000-0000-4000-8000-000000000001' then raise exception 'wrong claim';end if;
 if public.cf_daily_report_claim()->>'user_id'<>'00000000-0000-4000-8000-000000000002' then raise exception 'lease replayed';end if;
 begin
  perform public.cf_daily_report_finish((j->>'user_id')::uuid,(j->>'day')::date,gen_random_uuid(),'{"rule":1,"needsReview":false,"analysis":{},"nextDay":{}}',1,1,'synthetic');raise exception 'stale lease accepted';
 exception when serialization_failure then null;end;
 perform public.cf_daily_report_finish((j->>'user_id')::uuid,(j->>'day')::date,(j->>'lease')::uuid,'{"rule":1,"needsReview":true,"analysis":{"summary":"合成模糊图片"},"nextDay":{}}',100,10,'synthetic-review');
 if not exists(select 1 from public.cf_daily_tasks where user_id=(j->>'user_id')::uuid) or exists(select 1 from public.cf_daily_photo_cleanup) then raise exception 'review deleted source';end if;
 -- A new audited worker attempt after a human/operator resolves the issue.
 update public.cf_daily_report_jobs set status='queued' where user_id=(j->>'user_id')::uuid;
 j:=public.cf_daily_report_claim();
 perform public.cf_daily_report_finish((j->>'user_id')::uuid,(j->>'day')::date,(j->>'lease')::uuid,'{"rule":1,"needsReview":false,"analysis":{"summary":"合成正式日报"},"nextDay":{}}',100,10,'synthetic-ready');
 if exists(select 1 from public.cf_daily_tasks where user_id=(j->>'user_id')::uuid) then raise exception 'ready did not prune row';end if;
 if (select count(*) from public.cf_daily_photo_cleanup)<>1 then raise exception 'cleanup missing';end if;
 if jsonb_array_length(public.cf_daily_report_history(month))<1 then raise exception 'member report history missing';end if;
 after_summary:=public.cf_daily_task_read(month)->'summaries';
 if before_summary is distinct from after_summary then raise exception 'archive changed monthly penalty: % %',before_summary,after_summary;end if;
 -- Replay is idempotent, never creates duplicate reports or cleanup paths.
 perform public.cf_daily_report_finish((j->>'user_id')::uuid,(j->>'day')::date,(j->>'lease')::uuid,'{"rule":1,"needsReview":false,"analysis":{},"nextDay":{}}',100,10,'synthetic-ready');
 if (select count(*) from public.cf_daily_reports)<>1 then raise exception 'duplicate report';end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true);
 begin perform public.cf_daily_report_history(month);raise exception 'stranger read report';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
 if public.cf_daily_photo_cleanup_list()<>'[]'::jsonb then raise exception 'partner cleanup leak';end if;
 update public.cf_daily_ai_budget set daily_attempt_limit=1;
 if public.cf_daily_report_claim()->>'blocked'='budget' then raise exception 'legacy cap still applied';end if;
end $$;
set local role authenticated;
do $$begin
 if has_table_privilege('authenticated','public.cf_daily_reports','INSERT') then raise exception 'client can forge report';end if;
 if has_function_privilege('authenticated','public.cf_daily_report_claim()','EXECUTE') then raise exception 'client can spend budget';end if;
 if has_function_privilege('authenticated','public.cf_daily_report_finish(uuid,date,uuid,jsonb,integer,integer,text)','EXECUTE') then raise exception 'client can erase sources';end if;
end $$;
reset role;
do $$declare u uuid:='00000000-0000-4000-8000-000000000001';d date:=(now() at time zone 'Asia/Shanghai')::date;p text;r jsonb;
begin
 p:=u::text||'/'||d::text||'/weight/remove-test';
 insert into public.cf_daily_tasks(user_id,day,sleep,meal_entries,weight_photos) values(u,d,8,'{"breakfast":{"photos":[],"notes":"preserve","skipped":true},"lunch":{"photos":[],"notes":"","skipped":true},"dinner":{"photos":[],"notes":"","skipped":true}}',array[p]);
 insert into storage.objects values('cf-meal-photos',p);
 perform set_config('request.jwt.claim.sub',u::text,true);
 if (now() at time zone 'Asia/Shanghai')::time>=time '23:00' then
  begin perform public.cf_daily_photo_remove(d,'weight',p,array[p]);raise exception 'cutoff bypass';exception when invalid_parameter_value then null;end;
 else
  begin perform public.cf_daily_photo_remove(d,'weight',p,array[]::text[]);raise exception 'stale photo list accepted';exception when serialization_failure then null;end;
  r:=public.cf_daily_photo_remove(d,'weight',p,array[p]);
  if r->'tasks'->>'sleep'<>'8' or r->'tasks'->'meals'->'breakfast'->>'notes'<>'preserve' or r->'tasks'->'weightPhotos'<>'[]'::jsonb then raise exception 'deletion corrupted other fields';end if;
  if not exists(select 1 from public.cf_daily_photo_cleanup where path=p) then raise exception 'removed photo not queued';end if;
  begin perform public.cf_daily_task_save_v2(d,8,r->'tasks'->'meals',array[p],'',null);raise exception 'removed path resurrected';exception when serialization_failure then null;end;
 end if;
end $$;
rollback;
