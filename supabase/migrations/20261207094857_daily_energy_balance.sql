begin;
create table public.cf_daily_energy(
 user_id uuid not null references public.cf_members(user_id) on delete cascade,day date not null,source_hash text not null,
 status text not null check(status in ('processing','ready','failed')),result jsonb,lease uuid not null,lease_until timestamptz not null,
 primary key(user_id,day)
);
alter table public.cf_daily_energy enable row level security;
revoke all on public.cf_daily_energy from public,anon,authenticated;
grant all on public.cf_daily_energy to service_role;
create function public.cf_energy_hash(p_user uuid,p_day date) returns text language sql stable security definer set search_path='' as $$
 select md5(jsonb_build_object('tasks',to_jsonb(t),'meals',coalesce((select jsonb_agg(jsonb_build_object('kind',f.kind,'result',f.result) order by f.kind) from public.cf_meal_feedback f where f.user_id=p_user and f.day=p_day and f.status='ready' and f.source_hash=md5((t.meal_entries->f.kind)::text)),'[]'::jsonb))::text) from public.cf_daily_tasks t where t.user_id=p_user and t.day=p_day;
$$;
create function public.cf_energy_read(p_day date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); e public.cf_daily_energy%rowtype;h text;
begin
 if u is null or not exists(select 1 from public.cf_members where user_id=u) then raise exception 'member required' using errcode='42501';end if;
 h:=public.cf_energy_hash(u,p_day);select * into e from public.cf_daily_energy where user_id=u and day=p_day;
 return jsonb_build_object('hasSource',h is not null,'status',case when e.user_id is null then 'missing' when e.source_hash is distinct from h then 'stale' when e.status='processing' and e.lease_until<now() then 'failed' else e.status end,'result',case when e.source_hash=h and e.status='ready' then e.result else null end);
end $$;
create function public.cf_energy_claim(p_user uuid,p_day date) returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.cf_daily_energy%rowtype;t public.cf_daily_tasks%rowtype;h text;token uuid:=gen_random_uuid();stamp timestamp:=clock_timestamp() at time zone 'Asia/Shanghai';
begin
 perform pg_advisory_xact_lock(61073436);
 if not exists(select 1 from public.cf_members where user_id=p_user) or p_day is distinct from stamp::date or stamp::time>=time '23:00' then return jsonb_build_object('state','empty');end if;
 select * into t from public.cf_daily_tasks where user_id=p_user and day=p_day;h:=public.cf_energy_hash(p_user,p_day);if h is null then return jsonb_build_object('state','empty');end if;
 select * into e from public.cf_daily_energy where user_id=p_user and day=p_day;
 if e.source_hash=h and (e.status='ready' or (e.status='processing' and e.lease_until>now())) then return jsonb_build_object('state','cached');end if;
 if (select count(*) from public.cf_daily_ai_attempts where (started_at at time zone 'Asia/Shanghai')::date=stamp::date)>=20 or (select count(*) from public.cf_daily_ai_attempts where started_at>=date_trunc('month',stamp) at time zone 'Asia/Shanghai')>=1000 or not public.cf_ai_reserve(token) then return jsonb_build_object('state','budget');end if;
 insert into public.cf_daily_ai_attempts(user_id,day,lease) values(p_user,p_day,token);
 insert into public.cf_daily_energy values(p_user,p_day,h,'processing',null,token,now()+interval '2 minutes') on conflict(user_id,day) do update set source_hash=h,status='processing',result=null,lease=token,lease_until=excluded.lease_until;
 return jsonb_build_object('state','claimed','lease',token,'hash',h,'source',jsonb_build_object('member',(select role from public.cf_members where user_id=p_user),'activity',t.activity,'sleep',t.sleep,'period',t.period,'weightPhotos',t.weight_photos));
end $$;
create function public.cf_energy_finish(p_user uuid,p_day date,p_lease uuid,p_hash text,p_result jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.cf_daily_energy set result=p_result,status=case when p_result is null or p_hash is distinct from public.cf_energy_hash(p_user,p_day) then 'failed' else 'ready' end where user_id=p_user and day=p_day and lease=p_lease and source_hash=p_hash;
end $$;
create function public.cf_energy_archive() returns trigger language plpgsql security definer set search_path='' as $$
declare e public.cf_daily_energy%rowtype;
begin
 select * into e from public.cf_daily_energy where user_id=new.user_id and day=new.day;
 if e.status='ready' and e.source_hash=public.cf_energy_hash(new.user_id,new.day) then new.report:=new.report||jsonb_build_object('energyExpenditure',e.result);end if;
 if new.report->>'needsReview'='false' then delete from public.cf_daily_energy where user_id=new.user_id and day=new.day;end if;
 return new;
end $$;
create trigger cf_archive_energy before insert or update on public.cf_daily_reports for each row execute function public.cf_energy_archive();
revoke all on function public.cf_energy_hash(uuid,date),public.cf_energy_claim(uuid,date),public.cf_energy_finish(uuid,date,uuid,text,jsonb),public.cf_energy_archive() from public,anon,authenticated;
grant execute on function public.cf_energy_claim(uuid,date),public.cf_energy_finish(uuid,date,uuid,text,jsonb) to service_role;
revoke all on function public.cf_energy_read(date) from public,anon;
grant execute on function public.cf_energy_read(date) to authenticated;
commit;
