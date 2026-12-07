-- Couple-owned display profiles. Canonical membership and ownership never change.
begin;
create table public.cf_member_display(
 role text primary key references public.cf_members(role) on delete cascade,
 display_name text not null check(length(btrim(display_name)) between 1 and 20),
 avatar text not null check(avatar in ('male','female') or (length(avatar)<=110000 and avatar ~ '^data:image/webp;base64,[A-Za-z0-9+/]+=*$')),
 revision integer not null check(revision>0)
);
alter table public.cf_member_display enable row level security;
revoke all on public.cf_member_display from public,anon,authenticated;
create function public.cf_pair_profiles() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.cf_members where user_id=auth.uid()) then raise exception 'member required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('role',m.role,'name',coalesce(p.display_name,m.role),'avatar',coalesce(p.avatar,case m.role when '女方' then 'female' else 'male' end),'revision',coalesce(p.revision,0)) order by m.role) from public.cf_members m left join public.cf_member_display p on p.role=m.role),'[]'::jsonb);
end $$;
create function public.cf_pair_profile_save(p_role text,p_revision integer,p_name text,p_avatar text) returns jsonb language plpgsql security definer set search_path='' as $$
declare actual integer;
begin
 if auth.uid() is null or not exists(select 1 from public.cf_members where user_id=auth.uid()) then raise exception 'member required' using errcode='42501';end if;
 if p_role is null or not exists(select 1 from public.cf_members where role=p_role) or p_revision is null or p_revision<0 or p_name is null or length(btrim(p_name)) not between 1 and 20 or p_avatar is null or not (p_avatar in ('male','female') or (length(p_avatar)<=110000 and p_avatar ~ '^data:image/webp;base64,[A-Za-z0-9+/]+=*$')) then raise exception 'invalid display profile' using errcode='22023';end if;
 perform pg_advisory_xact_lock(61073435);
 select revision into actual from public.cf_member_display where role=p_role;
 if coalesce(actual,0)<>p_revision then raise exception 'profile changed' using errcode='40001';end if;
 insert into public.cf_member_display values(p_role,btrim(p_name),p_avatar,p_revision+1) on conflict(role) do update set display_name=excluded.display_name,avatar=excluded.avatar,revision=excluded.revision;
 return public.cf_pair_profiles();
end $$;
revoke all on function public.cf_pair_profiles(),public.cf_pair_profile_save(text,integer,text,text) from public,anon;
grant execute on function public.cf_pair_profiles(),public.cf_pair_profile_save(text,integer,text,text) to authenticated;

-- Shared monetary reservations for instant meals and nightly reports. No blind refund
-- after timeouts: provider may have charged despite the lost response.
create table public.cf_ai_spend(
 lease uuid primary key, started_at timestamptz not null default now(), amount numeric not null check(amount between 0 and 4), settled boolean not null default false
);
alter table public.cf_ai_spend enable row level security;
revoke all on public.cf_ai_spend from public,anon,authenticated;
-- Preserve earlier attempts, including conservative holds for unknown usage.
insert into public.cf_ai_spend(lease,started_at,amount,settled)
 select lease,started_at,case when input_tokens is null or output_tokens is null then 4 else least(4,greatest(.0001,(input_tokens*3::numeric+output_tokens*12::numeric)/1000000)) end,input_tokens is not null and output_tokens is not null from public.cf_daily_ai_attempts;
create function public.cf_ai_reserve(p_lease uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare stamp timestamptz:=clock_timestamp();
begin
 perform pg_advisory_xact_lock(61073436);
 if exists(select 1 from public.cf_ai_spend where lease=p_lease) then return true;end if;
 if p_lease is null or stamp>=timestamptz '2027-01-07 00:00:00+08' or not coalesce((select enabled from public.cf_daily_ai_budget where id),false) then return false;end if;
 if (select coalesce(sum(amount),0) from public.cf_ai_spend where started_at>=date_trunc('month',stamp at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai')+4>30 then return false;end if;
 insert into public.cf_ai_spend(lease,amount) values(p_lease,4);return true;
end $$;
create function public.cf_ai_settle(p_lease uuid,p_input integer,p_output integer) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_input is null or p_output is null or p_input<0 or p_input>1000000 or p_output<0 or p_output>3500 then return;end if;
 update public.cf_ai_spend set amount=greatest(.0001,(p_input*3::numeric+p_output*12::numeric)/1000000),settled=true where lease=p_lease and not settled;
end $$;
alter table public.cf_daily_ai_budget drop constraint cf_daily_ai_budget_monthly_attempt_limit_check;
alter table public.cf_daily_ai_budget add constraint cf_daily_ai_budget_monthly_attempt_limit_check check(monthly_attempt_limit between 1 and 1000);
update public.cf_daily_ai_budget set daily_attempt_limit=20,monthly_attempt_limit=1000;
create table public.cf_meal_feedback(
 user_id uuid not null references public.cf_members(user_id) on delete cascade,day date not null,kind text not null check(kind in ('breakfast','lunch','dinner','snack')),
 source_hash text not null,status text not null check(status in ('processing','ready','failed')),result jsonb,confirmed boolean not null default false,
 lease uuid not null,lease_until timestamptz not null,primary key(user_id,day,kind)
);
alter table public.cf_meal_feedback enable row level security;
revoke all on public.cf_meal_feedback from public,anon,authenticated;
create function public.cf_meal_feedback_read(p_day date) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.cf_members where user_id=auth.uid()) then raise exception 'member required' using errcode='42501';end if;
 return jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('member',m.role,'kind',f.kind,'hash',f.source_hash,'status',case when f.status='processing' and f.lease_until<now() then 'failed' else f.status end,'result',f.result,'confirmed',f.confirmed)) from public.cf_meal_feedback f join public.cf_members m on m.user_id=f.user_id left join public.cf_daily_tasks t on t.user_id=f.user_id and t.day=f.day where f.day=p_day and (f.source_hash=md5((t.meal_entries->f.kind)::text) or (t.user_id is null and exists(select 1 from public.cf_daily_reports d where d.user_id=f.user_id and d.day=f.day)))),'[]'::jsonb),
 'budget',jsonb_build_object('limit',30,'reservedAndUsed',coalesce((select sum(amount) from public.cf_ai_spend where started_at>=date_trunc('month',now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai'),0)));
end $$;
create function public.cf_meal_feedback_claim(p_user uuid,p_day date,p_kind text) returns jsonb language plpgsql security definer set search_path='' as $$
declare source jsonb;h text;f public.cf_meal_feedback%rowtype;token uuid:=gen_random_uuid();stamp timestamptz:=clock_timestamp();
begin
 perform pg_advisory_xact_lock(61073436);
 if p_day is distinct from (stamp at time zone 'Asia/Shanghai')::date or p_kind is null or p_kind not in ('breakfast','lunch','dinner','snack') or not exists(select 1 from public.cf_members where user_id=p_user) then raise exception 'invalid meal request' using errcode='22023';end if;
 select meal_entries->p_kind into source from public.cf_daily_tasks where user_id=p_user and day=p_day;
 if source is null or coalesce((source->>'skipped')::boolean,false) or (jsonb_array_length(coalesce(source->'photos','[]'::jsonb))=0 and coalesce(source->>'notes','')='') then return jsonb_build_object('state','empty');end if;
 h:=md5(source::text);select * into f from public.cf_meal_feedback where user_id=p_user and day=p_day and kind=p_kind;
 if f.source_hash=h and (f.status='ready' or (f.status='processing' and f.lease_until>stamp)) then return jsonb_build_object('state','cached');end if;
 if (select count(*) from public.cf_daily_ai_attempts where (started_at at time zone 'Asia/Shanghai')::date=(stamp at time zone 'Asia/Shanghai')::date)>=20 or (select count(*) from public.cf_daily_ai_attempts where started_at>=date_trunc('month',stamp at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai')>=1000 or not public.cf_ai_reserve(token) then return jsonb_build_object('state','budget');end if;
 insert into public.cf_daily_ai_attempts(user_id,day,lease) values(p_user,p_day,token);
 insert into public.cf_meal_feedback values(p_user,p_day,p_kind,h,'processing',null,false,token,stamp+interval '2 minutes') on conflict(user_id,day,kind) do update set source_hash=h,status='processing',result=null,confirmed=false,lease=token,lease_until=excluded.lease_until;
 return jsonb_build_object('state','claimed','lease',token,'source',source,'hash',h);
end $$;
create function public.cf_meal_feedback_finish(p_user uuid,p_day date,p_kind text,p_lease uuid,p_result jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.cf_meal_feedback set result=p_result,status=case when p_result is null then 'failed' else 'ready' end where user_id=p_user and day=p_day and kind=p_kind and lease=p_lease;
end $$;
create function public.cf_meal_feedback_confirm(p_day date,p_kind text,p_hash text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.cf_members where user_id=auth.uid()) then raise exception 'member required' using errcode='42501';end if;
 update public.cf_meal_feedback f set confirmed=true where f.user_id=auth.uid() and day=p_day and kind=p_kind and source_hash=p_hash and status='ready' and (result->>'minKcal') is not null and (result->>'maxKcal') is not null and exists(select 1 from public.cf_daily_tasks t where t.user_id=f.user_id and t.day=f.day and md5((t.meal_entries->f.kind)::text)=f.source_hash);
 if not found then raise exception 'meal changed' using errcode='40001';end if;
 return public.cf_meal_feedback_read(p_day);
end $$;
revoke all on function public.cf_ai_reserve(uuid),public.cf_ai_settle(uuid,integer,integer),public.cf_meal_feedback_claim(uuid,date,text),public.cf_meal_feedback_finish(uuid,date,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.cf_ai_reserve(uuid),public.cf_ai_settle(uuid,integer,integer),public.cf_meal_feedback_claim(uuid,date,text),public.cf_meal_feedback_finish(uuid,date,text,uuid,jsonb) to service_role;
revoke all on function public.cf_meal_feedback_read(date),public.cf_meal_feedback_confirm(date,text,text) from public,anon;
grant execute on function public.cf_meal_feedback_read(date),public.cf_meal_feedback_confirm(date,text,text) to authenticated;
grant all on public.cf_meal_feedback,public.cf_ai_spend to service_role;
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
 return jsonb_build_object('user_id',j.user_id,'day',j.day,'lease',token,'tasks',to_jsonb(t),
 'member',(select role from public.cf_members where user_id=j.user_id),
 'mealEnergy',coalesce((select jsonb_agg(jsonb_build_object('kind',f.kind,'result',f.result,'confirmed',f.confirmed)) from public.cf_meal_feedback f where f.user_id=j.user_id and f.day=j.day and f.status='ready' and f.source_hash=md5((t.meal_entries->f.kind)::text)),'[]'::jsonb),
 'management',(select public.cf_management_report(e.answers) from public.cf_management_evidence e where e.user_id=j.user_id and e.day=j.day),
 'history',(select coalesce(jsonb_agg(jsonb_build_object('day',r.day,'measurement',r.report->'measurement','period',r.report->'period')),'[]'::jsonb) from public.cf_daily_reports r where r.user_id=j.user_id and r.day>=j.day-14 and r.day<j.day));
end $$;
commit;
