begin;
alter table public.cf_daily_tasks add column sleep_sessions jsonb;
alter table public.cf_daily_energy add column context jsonb,add column photo_hash text;
create function public.cf_sleep_hours(p_sessions jsonb,p_day date) returns numeric language plpgsql stable set search_path='' as $$
declare s jsonb;a timestamp;b timestamp;previous_end timestamp;total numeric:=0;night_count integer:=0;
begin
 if p_sessions is null then return null;end if;
 if jsonb_typeof(p_sessions)<>'array' or jsonb_array_length(p_sessions)>13 then raise exception 'invalid sleep sessions' using errcode='22023';end if;
 for s in select value from jsonb_array_elements(p_sessions) order by value->>'start' loop
 if jsonb_typeof(s)<>'object' or s-'kind'-'start'-'end'<>'{}'::jsonb or coalesce(s->>'kind','') not in ('night','nap') or coalesce(s->>'start','')!~'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' or coalesce(s->>'end','')!~'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' then raise exception 'invalid sleep interval' using errcode='22023';end if;
 a:=(s->>'start')::timestamp;b:=(s->>'end')::timestamp;
 if a>=b or a<(p_day-1)::timestamp or b>=(p_day+1)::timestamp or b>(statement_timestamp() at time zone 'Asia/Shanghai') or (previous_end is not null and a<previous_end) then raise exception 'overlapping or future sleep interval' using errcode='22023';end if;
 if s->>'kind'='night' then night_count:=night_count+1;end if;
 total:=total+extract(epoch from b-a)/3600;previous_end:=b;
 end loop;
 if total>24 or night_count>1 then raise exception 'invalid sleep duration' using errcode='22023';end if;
 return case when night_count=1 then round(total,2) else null end;
end $$;
alter function public.cf_daily_task_read(date) rename to cf_daily_task_read_before_sleep;
revoke all on function public.cf_daily_task_read_before_sleep(date) from public,anon,authenticated;
create function public.cf_daily_task_read(p_month date default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb;
begin
 r:=public.cf_daily_task_read_before_sleep(p_month);
 return jsonb_set(r,'{tasks,sleepSessions}',coalesce((select sleep_sessions from public.cf_daily_tasks where user_id=auth.uid() and day=(r->>'day')::date),'null'::jsonb));
end $$;
revoke all on function public.cf_daily_task_read(date) from public,anon;
grant execute on function public.cf_daily_task_read(date) to authenticated;
create function public.cf_daily_task_save_v3(p_day date,p_sleep numeric,p_entries jsonb,p_weight text[],p_activity text,p_period text,p_sessions jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.cf_members where user_id=auth.uid()) then raise exception 'member required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(61061195);
 if p_sessions is not null then p_sleep:=public.cf_sleep_hours(p_sessions,p_day);end if;
 perform public.cf_daily_task_save_v2(p_day,p_sleep,p_entries,p_weight,p_activity,p_period);
 if p_sessions is not null then update public.cf_daily_tasks set sleep_sessions=p_sessions where user_id=auth.uid() and day=p_day;end if;
 return public.cf_daily_task_read();
end $$;
revoke all on function public.cf_daily_task_save_v3(date,numeric,jsonb,text[],text,text,jsonb) from public,anon;
grant execute on function public.cf_daily_task_save_v3(date,numeric,jsonb,text[],text,text,jsonb) to authenticated;
revoke all on function public.cf_sleep_hours(jsonb,date) from public,anon,authenticated;
create or replace function public.cf_daily_pair_records(p_month date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists (select 1 from public.cf_members m where m.user_id=(select auth.uid()) and m.role in ('男方','女方')) then
    raise exception 'member required' using errcode='42501';
  end if;
  if p_month is null or p_month<>date_trunc('month',p_month)::date or p_month>(statement_timestamp() at time zone 'Asia/Shanghai')::date then
    raise exception 'invalid month' using errcode='22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'day',t.day,'member',m.role,'sleep',t.sleep,'sleepSessions',t.sleep_sessions,'meals',t.meal_entries,'weightPhotos',t.weight_photos,
      'legacyMealPhotos',t.meal_photos,'legacyMealNotes',t.meal_notes,'activity',t.activity,'period',t.period
    ) order by t.day desc,m.role)
    from public.cf_daily_tasks t join public.cf_members m on m.user_id=t.user_id
    where t.day>=p_month and t.day<p_month+interval '1 month' and m.role in ('男方','女方')
  ),'[]'::jsonb);
end $$;
revoke all on function public.cf_daily_pair_records(date) from public,anon,authenticated;
grant execute on function public.cf_daily_pair_records(date) to authenticated;


create or replace function public.cf_energy_hash(p_user uuid,p_day date) returns text language sql stable security definer set search_path='' as $$
 select md5(jsonb_build_object('activity',t.activity,'sleep',t.sleep,'sleepSessions',t.sleep_sessions,'period',t.period,'weightPhotos',t.weight_photos)::text) from public.cf_daily_tasks t where t.user_id=p_user and t.day=p_day;
$$;
create or replace function public.cf_energy_claim(p_user uuid,p_day date) returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.cf_daily_energy%rowtype;t public.cf_daily_tasks%rowtype;h text;token uuid:=gen_random_uuid();photos_hash text;reuse boolean;stamp timestamp:=clock_timestamp() at time zone 'Asia/Shanghai';
begin
 perform pg_advisory_xact_lock(61073436);
 if not exists(select 1 from public.cf_members where user_id=p_user) or p_day is distinct from stamp::date or stamp::time>=time '23:00' then return jsonb_build_object('state','empty');end if;
 select * into t from public.cf_daily_tasks where user_id=p_user and day=p_day;h:=public.cf_energy_hash(p_user,p_day);if h is null then return jsonb_build_object('state','empty');end if;
 select * into e from public.cf_daily_energy where user_id=p_user and day=p_day;
 photos_hash:=md5(to_jsonb(t.weight_photos)::text);reuse:=e.context is not null and e.photo_hash=photos_hash;
 if e.source_hash=h and (e.status='ready' or (e.status='processing' and e.lease_until>now())) then return jsonb_build_object('state','cached');end if;
 if (select count(*) from public.cf_daily_ai_attempts where (started_at at time zone 'Asia/Shanghai')::date=stamp::date)>=20 or (select count(*) from public.cf_daily_ai_attempts where started_at>=date_trunc('month',stamp) at time zone 'Asia/Shanghai')>=1000 or not public.cf_ai_reserve(token) then return jsonb_build_object('state','budget');end if;
 insert into public.cf_daily_ai_attempts(user_id,day,lease) values(p_user,p_day,token);
 insert into public.cf_daily_energy(user_id,day,source_hash,status,result,lease,lease_until) values(p_user,p_day,h,'processing',null,token,now()+interval '2 minutes') on conflict(user_id,day) do update set source_hash=h,status='processing',result=null,lease=token,lease_until=excluded.lease_until;
 return jsonb_build_object('state','claimed','lease',token,'hash',h,'source',jsonb_build_object('member',(select role from public.cf_members where user_id=p_user),'activity',t.activity,'sleep',t.sleep,'sleepSessions',t.sleep_sessions,'period',t.period,'previous',case when reuse then e.context else null end,'weightPhotos',case when reuse then array[]::text[] else t.weight_photos end));
end $$;
create or replace function public.cf_energy_finish(p_user uuid,p_day date,p_lease uuid,p_hash text,p_result jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.cf_daily_energy set context=case when p_result is not null and p_hash=public.cf_energy_hash(p_user,p_day) then p_result else context end,photo_hash=case when p_result is not null and p_hash=public.cf_energy_hash(p_user,p_day) then (select md5(to_jsonb(t.weight_photos)::text) from public.cf_daily_tasks t where t.user_id=p_user and t.day=p_day) else photo_hash end,result=p_result,status=case when p_result is null or p_hash is distinct from public.cf_energy_hash(p_user,p_day) then 'failed' else 'ready' end where user_id=p_user and day=p_day and lease=p_lease and source_hash=p_hash;
end $$;
create or replace function public.cf_meal_feedback_claim(p_user uuid,p_day date,p_kind text) returns jsonb language plpgsql security definer set search_path='' as $$
declare source jsonb;h text;f public.cf_meal_feedback%rowtype;token uuid:=gen_random_uuid();stamp timestamptz:=clock_timestamp();
begin
 perform pg_advisory_xact_lock(61073436);
 if p_day is distinct from (stamp at time zone 'Asia/Shanghai')::date or p_kind is null or p_kind not in ('breakfast','lunch','dinner','snack') or not exists(select 1 from public.cf_members where user_id=p_user) then raise exception 'invalid meal request' using errcode='22023';end if;
 select meal_entries->p_kind into source from public.cf_daily_tasks where user_id=p_user and day=p_day;
 if source is null or coalesce((source->>'skipped')::boolean,false) or (jsonb_array_length(coalesce(source->'photos','[]'::jsonb))=0 and coalesce(source->>'notes','')='') then return jsonb_build_object('state','empty');end if;
 h:=md5(source::text);select * into f from public.cf_meal_feedback where user_id=p_user and day=p_day and kind=p_kind;
 if f.source_hash=h and ((f.status='ready' and f.result->>'rule'='2') or (f.status='processing' and f.lease_until>stamp)) then return jsonb_build_object('state','cached');end if;
 if (select count(*) from public.cf_daily_ai_attempts where (started_at at time zone 'Asia/Shanghai')::date=(stamp at time zone 'Asia/Shanghai')::date)>=20 or (select count(*) from public.cf_daily_ai_attempts where started_at>=date_trunc('month',stamp at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai')>=1000 or not public.cf_ai_reserve(token) then return jsonb_build_object('state','budget');end if;
 insert into public.cf_daily_ai_attempts(user_id,day,lease) values(p_user,p_day,token);
 insert into public.cf_meal_feedback values(p_user,p_day,p_kind,h,'processing',null,false,token,stamp+interval '2 minutes') on conflict(user_id,day,kind) do update set source_hash=h,status='processing',result=null,confirmed=false,lease=token,lease_until=excluded.lease_until;
 return jsonb_build_object('state','claimed','lease',token,'source',source,'hash',h,'photoHash',md5((source->'photos')::text),'previous',case when f.result->>'rule'='2' and f.result->>'photoHash'=md5((source->'photos')::text) then f.result else null end);
end $$;


create function public.cf_energy_day(p_user uuid,p_day date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t public.cf_daily_tasks%rowtype;r public.cf_daily_reports%rowtype;e public.cf_daily_energy%rowtype;h text;state text;result jsonb;foods jsonb;
begin
 select * into t from public.cf_daily_tasks where user_id=p_user and day=p_day;select * into r from public.cf_daily_reports where user_id=p_user and day=p_day;select * into e from public.cf_daily_energy where user_id=p_user and day=p_day;h:=public.cf_energy_hash(p_user,p_day);
 if t.user_id is null and r.report ? 'energyExpenditure' then state:='ready';result:=r.report->'energyExpenditure';
 elsif e.user_id is null then state:='missing';elsif e.source_hash is distinct from h then state:='stale';elsif e.status='processing' and e.lease_until<now() then state:='failed';else state:=e.status;end if;
 if state='ready' and result is null then result:=e.result;end if;
 select coalesce(jsonb_agg(jsonb_build_object('member',(select role from public.cf_members where user_id=p_user),'kind',f.kind,'status',f.status,'result',f.result)),'[]'::jsonb) into foods from public.cf_meal_feedback f where f.user_id=p_user and f.day=p_day and f.status='ready' and ((t.user_id is null and r.user_id is not null) or (f.result->>'rule'='2' and f.source_hash=md5((t.meal_entries->f.kind)::text)));
 return jsonb_build_object('member',(select role from public.cf_members where user_id=p_user),'hasSource',h is not null,'status',state,'result',result,'meals',coalesce(t.meal_entries,r.report->'mealRecordStatus','{}'::jsonb),'feedback',foods);
end $$;
create or replace function public.cf_energy_read(p_day date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();own jsonb;members jsonb;
begin
 if u is null or not exists(select 1 from public.cf_members where user_id=u) then raise exception 'member required' using errcode='42501';end if;
 own:=public.cf_energy_day(u,p_day);select jsonb_agg(public.cf_energy_day(m.user_id,p_day) order by m.role) into members from public.cf_members m;
 return own||jsonb_build_object('members',members,'archivedMeals',case when not (own->>'hasSource')::boolean then own->'meals' else null end);
end $$;
revoke all on function public.cf_energy_day(uuid,date) from public,anon,authenticated;
create or replace function public.cf_energy_archive() returns trigger language plpgsql security definer set search_path='' as $$
declare e public.cf_daily_energy%rowtype;meals jsonb;
begin
 select * into e from public.cf_daily_energy where user_id=new.user_id and day=new.day;
 select jsonb_object_agg(x.key,jsonb_build_object('skipped',coalesce((x.value->>'skipped')::boolean,false),'notes',case when coalesce(x.value->>'notes','')<>'' or jsonb_array_length(coalesce(x.value->'photos','[]'::jsonb))>0 then 'recorded' else '' end)) into meals from public.cf_daily_tasks t cross join lateral jsonb_each(t.meal_entries) x where t.user_id=new.user_id and t.day=new.day;
 if meals is not null then new.report:=new.report||jsonb_build_object('mealRecordStatus',meals);end if;
 if e.status='ready' and e.source_hash=public.cf_energy_hash(new.user_id,new.day) then new.report:=new.report||jsonb_build_object('energyExpenditure',e.result);end if;
 if new.report->>'needsReview'='false' then delete from public.cf_daily_energy where user_id=new.user_id and day=new.day;end if;return new;
end $$;
create or replace function public.cf_meal_feedback_read(p_day date) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.cf_members where user_id=auth.uid()) then raise exception 'member required' using errcode='42501';end if;
 return jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('member',m.role,'kind',f.kind,'hash',f.source_hash,'status',case when f.status='ready' and coalesce(f.result->>'rule','')<>'2' and t.user_id is not null then 'stale' when f.status='processing' and f.lease_until<now() then 'failed' else f.status end,'result',case when f.status='ready' and coalesce(f.result->>'rule','')<>'2' and t.user_id is not null then null else f.result end,'confirmed',f.confirmed)) from public.cf_meal_feedback f join public.cf_members m on m.user_id=f.user_id left join public.cf_daily_tasks t on t.user_id=f.user_id and t.day=f.day where f.day=p_day and (f.source_hash=md5((t.meal_entries->f.kind)::text) or (t.user_id is null and exists(select 1 from public.cf_daily_reports d where d.user_id=f.user_id and d.day=f.day)))),'[]'::jsonb),
 'budget',jsonb_build_object('limit',30,'reservedAndUsed',coalesce((select sum(amount) from public.cf_ai_spend where started_at>=date_trunc('month',now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai'),0)));
end $$;

commit;
