begin;
-- Reuse the existing management rubric and RPC contract; the current hosted
-- check-in schema had not deployed this independent assessment module.
create or replace function public.cf_management_report(p_answers jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb; w integer; pts numeric; covered integer:=0; total numeric:=0;
  review boolean:=false; parts jsonb:='{}'::jsonb;
begin
  if p_answers is null or jsonb_typeof(p_answers)<>'object' then
    raise exception 'invalid management answers' using errcode='22023';
  end if;
  for k,v in select key,value from jsonb_each(p_answers) loop
    if k not in ('nutrition','activity','sleep','adaptation')
      or jsonb_typeof(v)<>'string'
      or (v#>>'{}') not in ('met','partial','notMet','review') then
      raise exception 'invalid management answer' using errcode='22023';
    end if;
  end loop;
  for k,w in select * from (values ('nutrition',30),('activity',30),('sleep',25),('adaptation',15)) as rubric(key,weight) loop
    pts:=case p_answers->>k when 'met' then w when 'partial' then w::numeric/2 when 'notMet' then 0 else null end;
    if pts is not null then covered:=covered+w; total:=total+pts; end if;
    review:=review or coalesce(p_answers->>k='review',false);
    parts:=parts || jsonb_build_object(k,jsonb_build_object('weight',w,'state',p_answers->>k,'points',pts));
  end loop;
  return jsonb_build_object('rule',1,'coverage',covered,'score',case when covered=100 then total else null end,'needs_review',review,'parts',parts);
end $$;
revoke all on function public.cf_management_report(jsonb) from public,anon,authenticated;

create table if not exists public.cf_management_evidence (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  day date not null check(day>=date '2026-12-02'),
  rule integer not null default 1 check(rule=1),
  answers jsonb not null check(jsonb_typeof(answers)='object'),
  revision integer not null check(revision>0),
  updated_at timestamptz not null default now(),
  primary key(user_id,day)
);
alter table public.cf_management_evidence enable row level security;
revoke all on public.cf_management_evidence from public,anon,authenticated;
grant select on public.cf_management_evidence to authenticated;
drop policy if exists cf_management_own on public.cf_management_evidence;
create policy cf_management_own on public.cf_management_evidence for select to authenticated using(user_id=(select auth.uid()));

create or replace function public.cf_management_preview(p_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); e public.cf_management_evidence%rowtype; a jsonb;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  if p_day is null or p_day<date '2026-12-02' or p_day>(statement_timestamp() at time zone 'Asia/Shanghai')::date then
    raise exception 'invalid management date' using errcode='22023';
  end if;
  select * into e from public.cf_management_evidence where user_id=u and day=p_day;
  a:=coalesce(e.answers,'{}'::jsonb);
  return jsonb_build_object('day',p_day,'revision',coalesce(e.revision,0),'answers',a,'report',public.cf_management_report(a));
end $$;
create or replace function public.cf_save_management_evidence(p_day date,p_revision integer,p_answers jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); e public.cf_management_evidence%rowtype; report jsonb;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then raise exception 'member required' using errcode='42501';end if;
  perform pg_advisory_xact_lock(61061195);
  if p_day is null or p_day<date '2026-12-02' or p_day>(statement_timestamp() at time zone 'Asia/Shanghai')::date
    or p_revision is null or p_revision<0 then
    raise exception 'invalid management date or revision' using errcode='22023';
  end if;
  report:=public.cf_management_report(p_answers);
  select * into e from public.cf_management_evidence where user_id=u and day=p_day;
  if e.revision is not null and e.answers=p_answers then
    return jsonb_build_object('day',p_day,'revision',e.revision,'answers',e.answers,'report',report);
  end if;
  if coalesce(e.revision,0)<>p_revision then
    raise exception 'management version changed' using errcode='40001';
  end if;
  insert into public.cf_management_evidence as existing(user_id,day,answers,revision)
    values(u,p_day,p_answers,1)
    on conflict(user_id,day) do update set answers=excluded.answers,revision=existing.revision+1,updated_at=now()
    returning * into e;
  return jsonb_build_object('day',p_day,'revision',e.revision,'answers',e.answers,'report',report);
end $$;
revoke all on function public.cf_management_preview(date),public.cf_save_management_evidence(date,integer,jsonb) from public,anon,authenticated;
grant execute on function public.cf_management_preview(date),public.cf_save_management_evidence(date,integer,jsonb) to authenticated;

-- A report and its exact source fingerprint commit before any source deletion.
create table public.cf_daily_reports(
 user_id uuid not null references public.cf_members(user_id) on delete cascade,
 day date not null, report jsonb not null check(jsonb_typeof(report)='object'),
 missing text[] not null, missing_meals text[] not null, amount integer not null check(amount between 0 and 30),
 created_at timestamptz not null default now(), primary key(user_id,day)
);
create table public.cf_daily_report_jobs(
 user_id uuid not null references public.cf_members(user_id) on delete cascade,day date not null,
 status text not null default 'queued' check(status in ('queued','processing','retry','failed','needs_review','ready')),
 attempts integer not null default 0 check(attempts between 0 and 3),
 lease uuid,lease_until timestamptz,next_attempt timestamptz not null default now(),source_hash text,
 last_code text,primary key(user_id,day)
);
create table public.cf_daily_photo_cleanup(
 path text primary key,user_id uuid not null references public.cf_members(user_id) on delete cascade,
 created_at timestamptz not null default now()
);
create table public.cf_daily_ai_budget(
 id boolean primary key default true check(id),enabled boolean not null default false,
 daily_attempt_limit integer not null default 6 check(daily_attempt_limit between 1 and 20),
 monthly_attempt_limit integer not null default 100 check(monthly_attempt_limit between 1 and 100)
);
insert into public.cf_daily_ai_budget default values;
create table public.cf_daily_ai_attempts(
 id bigint generated always as identity primary key, user_id uuid not null, day date not null,
 lease uuid not null unique,started_at timestamptz not null default now(),
 input_tokens integer,output_tokens integer,response_id text
);
create table public.cf_daily_worker_auth(id boolean primary key default true check(id),token_hash bytea not null);
alter table public.cf_daily_reports enable row level security;
alter table public.cf_daily_report_jobs enable row level security;
alter table public.cf_daily_photo_cleanup enable row level security;
alter table public.cf_daily_ai_budget enable row level security;
alter table public.cf_daily_ai_attempts enable row level security;
alter table public.cf_daily_worker_auth enable row level security;
revoke all on public.cf_daily_reports,public.cf_daily_report_jobs,public.cf_daily_photo_cleanup,public.cf_daily_ai_budget,public.cf_daily_ai_attempts,public.cf_daily_worker_auth from public,anon,authenticated;
grant all on public.cf_daily_reports,public.cf_daily_report_jobs,public.cf_daily_photo_cleanup,public.cf_daily_ai_budget,public.cf_daily_ai_attempts,public.cf_daily_worker_auth to service_role;

create function public.cf_daily_photo_referenced(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select (auth.uid() is null or split_part(p_path,'/',1)=auth.uid()::text) and exists(select 1 from public.cf_daily_tasks t where p_path=any(t.weight_photos) or p_path=any(t.meal_photos)
  or exists(select 1 from jsonb_each(t.meal_entries) e where (e.value->'photos') ? p_path))
$$;
revoke all on function public.cf_daily_photo_referenced(text) from public,anon,authenticated;
grant execute on function public.cf_daily_photo_referenced(text) to authenticated,service_role;
create policy cf_daily_photo_unreferenced_owner_delete on storage.objects for delete to authenticated
using(bucket_id='cf-meal-photos' and split_part(name,'/',1)=(select auth.uid())::text and not public.cf_daily_photo_referenced(name));

create function public.cf_daily_photo_remove(p_day date,p_kind text,p_path text,p_expected text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();t public.cf_daily_tasks%rowtype;paths text[];stamp timestamp:=clock_timestamp() at time zone 'Asia/Shanghai';
begin
 if u is null or not exists(select 1 from public.cf_members where user_id=u) then raise exception 'member required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(61061195);
 if p_day is distinct from stamp::date or stamp::time>=time '23:00' or p_kind is null or p_kind not in ('breakfast','lunch','dinner','weight') then raise exception 'submission closed' using errcode='22023';end if;
 select * into t from public.cf_daily_tasks where user_id=u and day=p_day for update;
 paths:=case when p_kind='weight' then t.weight_photos else array(select jsonb_array_elements_text(t.meal_entries->p_kind->'photos')) end;
 if paths is distinct from p_expected or not coalesce(p_path=any(paths),false) then raise exception 'photo changed' using errcode='40001';end if;
 if split_part(p_path,'/',1)<>u::text then raise exception 'owner required' using errcode='42501';end if;
 if p_kind='weight' then update public.cf_daily_tasks set weight_photos=array_remove(paths,p_path) where user_id=u and day=p_day;
 else update public.cf_daily_tasks set meal_entries=jsonb_set(meal_entries,array[p_kind,'photos'],to_jsonb(array_remove(paths,p_path))) where user_id=u and day=p_day;end if;
 insert into public.cf_daily_photo_cleanup(path,user_id) values(p_path,u) on conflict do nothing;
 return public.cf_daily_task_read();
end $$;
create function public.cf_daily_photo_cleanup_list() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(path),'[]'::jsonb) from (select path from public.cf_daily_photo_cleanup where user_id=(select auth.uid()) and not public.cf_daily_photo_referenced(path) order by created_at limit 50) q
$$;
create function public.cf_daily_photo_cleanup_done(p_path text) returns void
language sql security definer set search_path='' as $$
 delete from public.cf_daily_photo_cleanup where path=p_path and user_id=(select auth.uid())
 and not exists(select 1 from storage.objects where bucket_id='cf-meal-photos' and name=p_path)
$$;
revoke all on function public.cf_daily_photo_remove(date,text,text,text[]),public.cf_daily_photo_cleanup_list(),public.cf_daily_photo_cleanup_done(text) from public,anon,authenticated;
grant execute on function public.cf_daily_photo_remove(date,text,text,text[]),public.cf_daily_photo_cleanup_list(),public.cf_daily_photo_cleanup_done(text) to authenticated;

create function public.cf_daily_worker_authorized(p_token text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select token_hash=sha256(convert_to(p_token,'UTF8')) from public.cf_daily_worker_auth where id),false)
$$;
create function public.cf_daily_report_enqueue() returns integer
language plpgsql security definer set search_path='' as $$
declare stamp timestamp:=clock_timestamp() at time zone 'Asia/Shanghai';counted integer;
begin
 perform pg_advisory_xact_lock(61061195);
 insert into public.cf_daily_report_jobs(user_id,day)
 select m.user_id,d::date from public.cf_members m cross join public.cf_daily_task_settings s
 cross join lateral generate_series(s.start_day::timestamp,(stamp::date-case when stamp::time>=time '23:00' then 0 else 1 end)::timestamp,interval '1 day') d
 where not exists(select 1 from public.cf_daily_reports r where r.user_id=m.user_id and r.day=d::date)
 on conflict do nothing;
 get diagnostics counted=row_count;return counted;
end $$;
create function public.cf_daily_report_claim() returns jsonb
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
 update public.cf_daily_report_jobs set status='processing',attempts=attempts+1,lease=token,lease_until=stamp+interval '5 minutes',source_hash=encode(sha256(convert_to(coalesce(to_jsonb(t)::text,'null'),'UTF8')),'hex') where user_id=j.user_id and day=j.day;
 insert into public.cf_daily_ai_attempts(user_id,day,lease) values(j.user_id,j.day,token);
 return jsonb_build_object('user_id',j.user_id,'day',j.day,'lease',token,'tasks',to_jsonb(t),
 'member',(select role from public.cf_members where user_id=j.user_id),
 'management',(select public.cf_management_report(e.answers) from public.cf_management_evidence e where e.user_id=j.user_id and e.day=j.day),
 'history',(select coalesce(jsonb_agg(jsonb_build_object('day',r.day,'measurement',r.report->'measurement','period',r.report->'period')),'[]'::jsonb) from public.cf_daily_reports r where r.user_id=j.user_id and r.day>=j.day-14 and r.day<j.day));
end $$;

create function public.cf_daily_report_finish(p_user uuid,p_day date,p_lease uuid,p_report jsonb,p_input integer,p_output integer,p_response text) returns void
language plpgsql security definer set search_path='' as $$
declare j public.cf_daily_report_jobs%rowtype;t public.cf_daily_tasks%rowtype;missing text[];missing_meals text[];path text;needs_review boolean;split_day date;
begin
 perform pg_advisory_xact_lock(61061195);
 select * into j from public.cf_daily_report_jobs where user_id=p_user and day=p_day for update;
 if j.status='ready' and j.lease=p_lease then return;end if;
 if j.status is distinct from 'processing' or j.lease is distinct from p_lease then raise exception 'stale lease' using errcode='40001';end if;
 select * into t from public.cf_daily_tasks where user_id=p_user and day=p_day for update;
 if encode(sha256(convert_to(coalesce(to_jsonb(t)::text,'null'),'UTF8')),'hex') is distinct from j.source_hash then raise exception 'source changed' using errcode='40001';end if;
 if p_report->>'rule' is distinct from '1' or jsonb_typeof(p_report->'needsReview') is distinct from 'boolean'
 or jsonb_typeof(p_report->'analysis') is distinct from 'object' or jsonb_typeof(p_report->'nextDay') is distinct from 'object'
 or p_response is null or length(p_response)>200 or octet_length(p_report::text)>100000 then raise exception 'invalid report' using errcode='22023';end if;
 select s.split_day into split_day from public.cf_daily_task_settings s where id;
 missing:=case when p_day<split_day then public.cf_daily_missing(t.sleep,t.meal_photos,t.condition) else public.cf_split_daily_missing(t.sleep,t.meal_entries,t.weight_photos) end;
 missing_meals:=case when p_day<split_day then array[]::text[] else public.cf_missing_meals(t.meal_entries) end;
 needs_review:=(p_report->>'needsReview')::boolean;
 insert into public.cf_daily_reports(user_id,day,report,missing,missing_meals,amount) values(p_user,p_day,p_report,missing,missing_meals,cardinality(missing)*10)
 on conflict(user_id,day) do update set report=excluded.report,missing=excluded.missing,missing_meals=excluded.missing_meals,amount=excluded.amount;
 update public.cf_daily_ai_attempts set input_tokens=p_input,output_tokens=p_output,response_id=p_response where lease=p_lease;
 update public.cf_daily_report_jobs set status=case when needs_review then 'needs_review' else 'ready' end,last_code=null where user_id=p_user and day=p_day;
 if needs_review then return;end if;
 -- These exact paths remain only in the retry queue until Storage confirms removal.
 for path in select distinct p from (
  select unnest(coalesce(t.meal_photos,'{}'::text[])||coalesce(t.weight_photos,'{}'::text[])) p
  union all select jsonb_array_elements_text(e.value->'photos') p from jsonb_each(coalesce(t.meal_entries,'{}'::jsonb)) e
 ) q loop
  if split_part(path,'/',1)<>p_user::text or split_part(path,'/',2)<>p_day::text then raise exception 'invalid source photo' using errcode='22023';end if;
  insert into public.cf_daily_photo_cleanup(path,user_id) values(path,p_user) on conflict do nothing;
 end loop;
 delete from public.cf_daily_tasks where user_id=p_user and day=p_day;
end $$;
create function public.cf_daily_report_fail(p_user uuid,p_day date,p_lease uuid,p_code text,p_retry boolean) returns void
language sql security definer set search_path='' as $$
 update public.cf_daily_report_jobs set status=case when p_retry and attempts<3 then 'retry' else 'failed' end,
 last_code=left(p_code,60),next_attempt=clock_timestamp()+interval '15 minutes'*attempts
 where user_id=p_user and day=p_day and lease=p_lease and status='processing'
$$;
revoke all on function public.cf_daily_worker_authorized(text),public.cf_daily_report_enqueue(),public.cf_daily_report_claim(),public.cf_daily_report_finish(uuid,date,uuid,jsonb,integer,integer,text),public.cf_daily_report_fail(uuid,date,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.cf_daily_worker_authorized(text),public.cf_daily_report_enqueue(),public.cf_daily_report_claim(),public.cf_daily_report_finish(uuid,date,uuid,jsonb,integer,integer,text),public.cf_daily_report_fail(uuid,date,uuid,text,boolean) to service_role;

create function public.cf_daily_report_history(p_month date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.cf_members where user_id=(select auth.uid())) then raise exception 'member required' using errcode='42501';end if;
 if p_month is null or p_month<>date_trunc('month',p_month)::date then raise exception 'invalid month' using errcode='22023';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('day',j.day,'member',m.role,'status',j.status,'attempts',j.attempts,'code',j.last_code,'report',r.report,'amount',r.amount,'cleanupPending',exists(select 1 from public.cf_daily_photo_cleanup c where c.user_id=j.user_id and split_part(c.path,'/',2)=j.day::text)) order by j.day desc,m.role)
 from public.cf_daily_report_jobs j join public.cf_members m on m.user_id=j.user_id left join public.cf_daily_reports r on r.user_id=j.user_id and r.day=j.day where j.day>=p_month and j.day<p_month+interval '1 month'),'[]'::jsonb);
end $$;
revoke all on function public.cf_daily_report_history(date) from public,anon,authenticated;
grant execute on function public.cf_daily_report_history(date) to authenticated;

-- Archived days continue contributing their original missing-task result.
alter function public.cf_daily_task_read(date) rename to cf_daily_task_read_before_reports;
revoke all on function public.cf_daily_task_read_before_reports(date) from public,anon,authenticated;
create function public.cf_daily_task_read(p_month date default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;summary jsonb;today date;month_start date;cutoff boolean;first_day date;split_start date;
begin
 result:=public.cf_daily_task_read_before_reports(p_month);today:=(result->>'day')::date;month_start:=coalesce(p_month,date_trunc('month',today)::date);cutoff:=(result->>'afterCutoff')::boolean;
 select start_day,split_day into first_day,split_start from public.cf_daily_task_settings where id;
 select coalesce(jsonb_agg(jsonb_build_object('member',m.role,'amount',coalesce(s.amount,0),'missingCount',coalesce(s.amount,0)/10,'days',coalesce(s.days,'[]'::jsonb)) order by m.role),'[]'::jsonb) into summary from public.cf_members m cross join lateral (
 select sum(cardinality(k.missing)*10) amount,jsonb_agg(jsonb_build_object('day',d.day,'missing',k.missing,'missingMeals',k.meals,'amount',cardinality(k.missing)*10) order by d.day) days
 from generate_series(greatest(month_start,first_day)::timestamp,least((month_start+interval '1 month -1 day')::date,today-case when cutoff then 0 else 1 end)::timestamp,interval '1 day') d(day)
 left join public.cf_daily_tasks t on t.day=d.day::date and t.user_id=m.user_id
 left join public.cf_daily_reports r on r.day=d.day::date and r.user_id=m.user_id
 cross join lateral(select coalesce(r.missing,case when d.day::date<split_start then public.cf_daily_missing(t.sleep,t.meal_photos,t.condition) else public.cf_split_daily_missing(t.sleep,t.meal_entries,t.weight_photos) end) missing,coalesce(r.missing_meals,case when d.day::date<split_start then array[]::text[] else public.cf_missing_meals(t.meal_entries) end) meals) k
 where first_day is not null and cardinality(k.missing)>0
 ) s;
 result:=jsonb_set(result,'{summaries}',summary);
 -- If the current day was archived after cutoff, keep its visible completion count.
 if exists(select 1 from public.cf_daily_reports where day=today) then
 result:=jsonb_set(result,'{todayProgress}',(select coalesce(jsonb_object_agg(m.role,3-cardinality(coalesce(r.missing,public.cf_split_daily_missing(t.sleep,t.meal_entries,t.weight_photos)))),'{}'::jsonb) from public.cf_members m left join public.cf_daily_reports r on r.user_id=m.user_id and r.day=today left join public.cf_daily_tasks t on t.user_id=m.user_id and t.day=today));end if;
 result:=result||jsonb_build_object('ai',jsonb_build_object('enabled',(select enabled from public.cf_daily_ai_budget where id),'dailyLimit',(select daily_attempt_limit from public.cf_daily_ai_budget where id),'monthlyLimit',(select monthly_attempt_limit from public.cf_daily_ai_budget where id),'dayCalls',(select count(*) from public.cf_daily_ai_attempts where (started_at at time zone 'Asia/Shanghai')::date=today),'monthCalls',(select count(*) from public.cf_daily_ai_attempts where date_trunc('month',started_at at time zone 'Asia/Shanghai')::date=date_trunc('month',today)::date)));
 return result;
end $$;
revoke all on function public.cf_daily_task_read(date) from public,anon,authenticated;
grant execute on function public.cf_daily_task_read(date) to authenticated;
-- Prevent a stale tab from reattaching a path already scheduled for deletion.
alter function public.cf_daily_task_save_v2(date,numeric,jsonb,text[],text,text) rename to cf_daily_task_save_v2_before_cleanup;
revoke all on function public.cf_daily_task_save_v2_before_cleanup(date,numeric,jsonb,text[],text,text) from public,anon,authenticated;
create function public.cf_daily_task_save_v2(p_day date,p_sleep numeric,p_entries jsonb,p_weight text[],p_activity text,p_period text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.cf_members where user_id=auth.uid()) then raise exception 'member required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(61061195);
 if exists(select 1 from public.cf_daily_photo_cleanup c where c.path=any(p_weight) or exists(select 1 from jsonb_each(p_entries) e where (e.value->'photos') ? c.path)) then
 raise exception 'removed photo cannot be restored' using errcode='40001';end if;
 return public.cf_daily_task_save_v2_before_cleanup(p_day,p_sleep,p_entries,p_weight,p_activity,p_period);
end $$;
revoke all on function public.cf_daily_task_save_v2(date,numeric,jsonb,text[],text,text) from public,anon,authenticated;
grant execute on function public.cf_daily_task_save_v2(date,numeric,jsonb,text[],text,text) to authenticated;
-- One synthetic connectivity check is also counted against the same limits.
create function public.cf_daily_report_diagnostic_claim() returns uuid
language plpgsql security definer set search_path='' as $$
declare b public.cf_daily_ai_budget%rowtype;stamp timestamptz:=clock_timestamp();token uuid:=gen_random_uuid();
begin
 perform pg_advisory_xact_lock(61061195);select * into b from public.cf_daily_ai_budget where id;
 if not b.enabled or (select count(*) from public.cf_daily_ai_attempts where started_at>=date_trunc('day',stamp at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai')>=b.daily_attempt_limit
 or (select count(*) from public.cf_daily_ai_attempts where started_at>=date_trunc('month',stamp at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai')>=b.monthly_attempt_limit then return null;end if;
 insert into public.cf_daily_ai_attempts(user_id,day,lease) values('00000000-0000-0000-0000-000000000000',(stamp at time zone 'Asia/Shanghai')::date,token);return token;
end $$;
revoke all on function public.cf_daily_report_diagnostic_claim() from public,anon,authenticated;
grant execute on function public.cf_daily_report_diagnostic_claim() to service_role;
commit;
