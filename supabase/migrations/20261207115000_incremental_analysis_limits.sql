begin;
alter table public.cf_daily_ai_budget drop constraint cf_daily_ai_budget_daily_attempt_limit_check,
 drop constraint cf_daily_ai_budget_monthly_attempt_limit_check;
alter table public.cf_daily_ai_budget add constraint cf_daily_ai_budget_daily_attempt_limit_check check(daily_attempt_limit between 1 and 50),
 add constraint cf_daily_ai_budget_monthly_attempt_limit_check check(monthly_attempt_limit between 1 and 1550);
update public.cf_daily_ai_budget set daily_attempt_limit=50,monthly_attempt_limit=1550;
alter table public.cf_meal_feedback add column source_snapshot jsonb, add column last_ready jsonb;
alter table public.cf_daily_energy add column source_facts jsonb, add column source_weight_photos text[];
create or replace function public.cf_energy_claim(p_user uuid,p_day date) returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.cf_daily_energy%rowtype;t public.cf_daily_tasks%rowtype;h text;token uuid:=gen_random_uuid();photos_hash text;reuse boolean; facts jsonb; delta jsonb; new_photos text[];stamp timestamp:=clock_timestamp() at time zone 'Asia/Shanghai';
begin
 perform pg_advisory_xact_lock(61073436);
 if not exists(select 1 from public.cf_members where user_id=p_user) or p_day is distinct from stamp::date or stamp::time>=time '23:00' then return jsonb_build_object('state','empty');end if;
 select * into t from public.cf_daily_tasks where user_id=p_user and day=p_day;h:=public.cf_energy_hash(p_user,p_day);if h is null then return jsonb_build_object('state','empty');end if;
 select * into e from public.cf_daily_energy where user_id=p_user and day=p_day;
 facts:=jsonb_build_object('member',(select role from public.cf_members where user_id=p_user),'activity',t.activity,'sleep',t.sleep,'sleepSessions',t.sleep_sessions,'period',t.period);
 photos_hash:=md5(to_jsonb(t.weight_photos)::text);reuse:=e.context is not null and (e.photo_hash=photos_hash or
  (e.source_weight_photos is not null and t.weight_photos @> e.source_weight_photos));
 new_photos:=case when not reuse then t.weight_photos when e.photo_hash=photos_hash then array[]::text[]
  else array(select photo from unnest(t.weight_photos) photo where not photo=any(e.source_weight_photos)) end;
 if e.source_hash=h and (e.status='ready' or (e.status='processing' and e.lease_until>now())) then return jsonb_build_object('state','cached');end if;
 if (select count(*) from public.cf_daily_ai_attempts where (started_at at time zone 'Asia/Shanghai')::date=stamp::date)>=50 or (select count(*) from public.cf_daily_ai_attempts where started_at>=date_trunc('month',stamp) at time zone 'Asia/Shanghai')>=1550 or not public.cf_ai_reserve(token) then return jsonb_build_object('state','budget');end if;
 insert into public.cf_daily_ai_attempts(user_id,day,lease) values(p_user,p_day,token);
 insert into public.cf_daily_energy(user_id,day,source_hash,status,result,lease,lease_until) values(p_user,p_day,h,'processing',null,token,now()+interval '2 minutes') on conflict(user_id,day) do update set source_hash=h,status='processing',result=null,lease=token,lease_until=excluded.lease_until;
 select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) into delta from jsonb_each(facts)
 where not reuse or value is distinct from e.source_facts->key;
 return jsonb_build_object('state','claimed','lease',token,'hash',h,'source',delta||jsonb_build_object('previous',case when reuse then e.context else null end,'weightPhotos',new_photos));
end $$;
create or replace function public.cf_energy_finish(p_user uuid,p_day date,p_lease uuid,p_hash text,p_result jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.cf_daily_energy set source_weight_photos=case when p_result is not null and p_hash=public.cf_energy_hash(p_user,p_day)
 then (select t.weight_photos from public.cf_daily_tasks t where t.user_id=p_user and t.day=p_day) else source_weight_photos end,
 source_facts=case when p_result is not null and p_hash=public.cf_energy_hash(p_user,p_day) then
 (select jsonb_build_object('member',(select role from public.cf_members where user_id=p_user),'activity',t.activity,'sleep',t.sleep,'sleepSessions',t.sleep_sessions,'period',t.period) from public.cf_daily_tasks t where t.user_id=p_user and t.day=p_day)
 else source_facts end,context=case when p_result is not null and p_hash=public.cf_energy_hash(p_user,p_day) then p_result else context end,photo_hash=case when p_result is not null and p_hash=public.cf_energy_hash(p_user,p_day) then (select md5(to_jsonb(t.weight_photos)::text) from public.cf_daily_tasks t where t.user_id=p_user and t.day=p_day) else photo_hash end,result=p_result,status=case when p_result is null or p_hash is distinct from public.cf_energy_hash(p_user,p_day) then 'failed' else 'ready' end where user_id=p_user and day=p_day and lease=p_lease and source_hash=p_hash;
end $$;
create or replace function public.cf_meal_feedback_claim(p_user uuid,p_day date,p_kind text) returns jsonb language plpgsql security definer set search_path='' as $$
declare source jsonb;h text;f public.cf_meal_feedback%rowtype;token uuid:=gen_random_uuid();stamp timestamptz:=clock_timestamp(); prior jsonb; delta jsonb;
begin
 perform pg_advisory_xact_lock(61073436);
 if p_day is distinct from (stamp at time zone 'Asia/Shanghai')::date or p_kind is null or p_kind not in ('breakfast','lunch','dinner','snack') or not exists(select 1 from public.cf_members where user_id=p_user) then raise exception 'invalid meal request' using errcode='22023';end if;
 select meal_entries->p_kind into source from public.cf_daily_tasks where user_id=p_user and day=p_day;
 if source is null or coalesce((source->>'skipped')::boolean,false) or (jsonb_array_length(coalesce(source->'photos','[]'::jsonb))=0 and coalesce(source->>'notes','')='') then return jsonb_build_object('state','empty');end if;
 h:=md5(source::text);select * into f from public.cf_meal_feedback where user_id=p_user and day=p_day and kind=p_kind;
 if f.source_hash=h and ((f.status='ready' and f.result->>'rule'='2') or (f.status='processing' and f.lease_until>stamp)) then return jsonb_build_object('state','cached');end if;
 if (select count(*) from public.cf_daily_ai_attempts where (started_at at time zone 'Asia/Shanghai')::date=(stamp at time zone 'Asia/Shanghai')::date)>=50 or (select count(*) from public.cf_daily_ai_attempts where started_at>=date_trunc('month',stamp at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai')>=1550 or not public.cf_ai_reserve(token) then return jsonb_build_object('state','budget');end if;
 prior:=case when coalesce(f.last_ready,f.result)->>'rule'='2' and (coalesce(f.last_ready,f.result)->>'photoHash'=md5((source->'photos')::text)
   or (jsonb_typeof(f.source_snapshot->'photos')='array' and (source->'photos') @> (f.source_snapshot->'photos'))) then coalesce(f.last_ready,f.result) end;
 delta:=source;
 if prior is not null then
  if source->'notes' is not distinct from f.source_snapshot->'notes' then delta:=delta-'notes';end if;
  if prior->>'photoHash'=md5((source->'photos')::text) then delta:=delta-'photos';
  else
   delta:=jsonb_set(delta,'{photos}',(select coalesce(jsonb_agg(photo order by ord),'[]'::jsonb) from jsonb_array_elements(source->'photos') with ordinality x(photo,ord) where not (f.source_snapshot->'photos') @> jsonb_build_array(photo)));
  end if;
 end if;
 insert into public.cf_daily_ai_attempts(user_id,day,lease) values(p_user,p_day,token);
 insert into public.cf_meal_feedback(user_id,day,kind,source_hash,status,result,confirmed,lease,lease_until) values(p_user,p_day,p_kind,h,'processing',null,false,token,stamp+interval '2 minutes') on conflict(user_id,day,kind) do update set source_hash=h,status='processing',result=null,confirmed=false,lease=token,lease_until=excluded.lease_until;
 return jsonb_build_object('state','claimed','lease',token,'source',delta,'sourceSnapshot',source,'hash',h,'photoHash',md5((source->'photos')::text),'previous',prior-'sourceSnapshot'-'photoHash');
end $$;
create or replace function public.cf_meal_feedback_finish(p_user uuid,p_day date,p_kind text,p_lease uuid,p_result jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.cf_meal_feedback set result=p_result-'sourceSnapshot',
  last_ready=coalesce(p_result-'sourceSnapshot',last_ready),
  source_snapshot=coalesce(p_result->'sourceSnapshot',source_snapshot),
  status=case when p_result is null then 'failed' else 'ready' end
 where user_id=p_user and day=p_day and kind=p_kind and lease=p_lease;
end $$;
commit;
