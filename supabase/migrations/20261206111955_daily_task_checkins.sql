begin;

create table public.cf_daily_task_settings (
  id boolean primary key default true check (id),
  start_day date not null
);
create table public.cf_daily_tasks (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  day date not null,
  sleep numeric check (sleep between 0 and 24),
  meal_photos text[] not null default '{}' check (cardinality(meal_photos) <= 9),
  meal_notes text not null default '' check (char_length(meal_notes)<=1000),
  condition text check (condition in ('normal','tired','unwell')),
  activity text not null default '' check (char_length(activity)<=500),
  primary key (user_id,day)
);
create table public.cf_daily_review_queue (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  day date not null,
  status text not null default 'queued' check (status in ('queued','processing','ready','failed','insufficient')),
  report jsonb,
  primary key (user_id,day)
);

alter table public.cf_daily_task_settings enable row level security;
alter table public.cf_daily_tasks enable row level security;
alter table public.cf_daily_review_queue enable row level security;
revoke all on public.cf_daily_task_settings,public.cf_daily_tasks,public.cf_daily_review_queue from public,anon,authenticated;
grant select on public.cf_daily_tasks to service_role;
grant select,update on public.cf_daily_review_queue to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('cf-meal-photos','cf-meal-photos',false,8388608,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy cf_meal_photo_owner_read on storage.objects for select to authenticated
using (bucket_id='cf-meal-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy cf_meal_photo_owner_insert on storage.objects for insert to authenticated
with check (bucket_id='cf-meal-photos' and (storage.foldername(name))[1]=(select auth.uid())::text
  and (storage.foldername(name))[2]=to_char(statement_timestamp() at time zone 'Asia/Shanghai','YYYY-MM-DD')
  and (statement_timestamp() at time zone 'Asia/Shanghai')::time<time '23:00');

create function public.cf_daily_missing(p_sleep numeric,p_photos text[],p_condition text) returns text[]
language sql immutable set search_path='' as $$
 select array_remove(array[
  case when p_sleep is null then 'sleep' end,
  case when coalesce(cardinality(p_photos),0)=0 then 'meals' end,
  case when p_condition is null then 'condition' end
 ],null)
$$;
revoke all on function public.cf_daily_missing(numeric,text[],text) from public,anon,authenticated;

create function public.cf_daily_task_read(p_month date default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  u uuid:=auth.uid(); own_role text; today date; cutoff boolean; first_day date; month_start date;
  task public.cf_daily_tasks%rowtype; review public.cf_daily_review_queue%rowtype; summary jsonb;
  local_time timestamp:=statement_timestamp() at time zone 'Asia/Shanghai';
begin
  select role into own_role from public.cf_members where user_id=u;
  if own_role is null then raise exception 'member required' using errcode='42501'; end if;
  today:=local_time::date;
  cutoff:=local_time::time>=time '23:00';
  month_start:=coalesce(p_month,date_trunc('month',today)::date);
  if month_start<>date_trunc('month',month_start)::date or month_start>today then
    raise exception 'invalid month' using errcode='22023';
  end if;
  select start_day into first_day from public.cf_daily_task_settings where id;
  select * into task from public.cf_daily_tasks where user_id=u and day=today;
  select * into review from public.cf_daily_review_queue where user_id=u and day=today;
  select coalesce(jsonb_agg(jsonb_build_object('member',m.role,'amount',coalesce(s.amount,0),
    'missingCount',coalesce(s.amount,0)/10,'days',coalesce(s.days,'[]'::jsonb)) order by m.role),'[]'::jsonb)
  into summary
  from public.cf_members m
  cross join lateral (
    select sum(cardinality(k.missing)*10) as amount,
      jsonb_agg(jsonb_build_object('day',d.day,'missing',k.missing,'amount',cardinality(k.missing)*10) order by d.day) as days
    from generate_series(greatest(month_start,first_day)::timestamp,
      least((month_start+interval '1 month -1 day')::date,today-case when cutoff then 0 else 1 end)::timestamp,interval '1 day') d(day)
    left join public.cf_daily_tasks t on t.day=d.day::date and t.user_id=m.user_id
    cross join lateral (select public.cf_daily_missing(t.sleep,t.meal_photos,t.condition) as missing) k
    where first_day is not null and cardinality(k.missing)>0
  ) s;
  return jsonb_build_object('enabled',first_day is not null and today>=first_day,'day',today,'afterCutoff',cutoff,'member',own_role,
    'tasks',jsonb_build_object('sleep',task.sleep,'photos',coalesce(task.meal_photos,'{}'::text[]),'mealNotes',coalesce(task.meal_notes,''),'condition',task.condition,'activity',coalesce(task.activity,'')),
    'month',to_char(month_start,'YYYY-MM'),'summaries',summary,
    'review',jsonb_build_object('status',coalesce(review.status,case when cutoff then 'pending' else 'scheduled' end),'report',review.report));
end $$;

create function public.cf_daily_task_save(p_day date,p_sleep numeric,p_photos text[],p_meal_notes text,p_condition text,p_activity text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); local_time timestamp; first_day date;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(61061195);
  local_time:=clock_timestamp() at time zone 'Asia/Shanghai';
  select start_day into first_day from public.cf_daily_task_settings where id;
  if first_day is null or p_day is distinct from local_time::date or p_day<first_day or local_time::time>=time '23:00' then
    raise exception 'daily submission closed' using errcode='22023';
  end if;
  if p_photos is null or cardinality(p_photos)>9 or cardinality(p_photos)<>(select count(distinct path) from unnest(p_photos) f(path))
    or exists(select 1 from unnest(p_photos) f(path) where split_part(path,'/',1)<>u::text
      or split_part(path,'/',2)<>p_day::text
      or not exists(select 1 from storage.objects where bucket_id='cf-meal-photos' and name=path))
  then raise exception 'invalid meal photos' using errcode='22023'; end if;
  insert into public.cf_daily_tasks(user_id,day,sleep,meal_photos,meal_notes,condition,activity)
  values(u,p_day,p_sleep,p_photos,coalesce(p_meal_notes,''),p_condition,coalesce(p_activity,''))
  on conflict(user_id,day) do update set sleep=excluded.sleep,meal_photos=excluded.meal_photos,
    meal_notes=excluded.meal_notes,condition=excluded.condition,activity=excluded.activity;
  return public.cf_daily_task_read();
end $$;

create function public.cf_daily_review_enqueue() returns integer
language plpgsql security definer set search_path='' as $$
declare local_time timestamp; first_day date; queued integer;
begin
  perform pg_advisory_xact_lock(61061195);
  local_time:=clock_timestamp() at time zone 'Asia/Shanghai';
  select start_day into first_day from public.cf_daily_task_settings where id;
  if first_day is null then return 0; end if;
  insert into public.cf_daily_review_queue(user_id,day,status)
  select m.user_id,d.day::date,
    case when t.sleep is null and coalesce(cardinality(t.meal_photos),0)=0 and t.condition is null
      and coalesce(t.meal_notes,'')='' and coalesce(t.activity,'')='' then 'insufficient' else 'queued' end
  from public.cf_members m
  cross join generate_series(first_day::timestamp,(local_time::date-case when local_time::time>=time '23:00' then 0 else 1 end)::timestamp,interval '1 day') d(day)
  left join public.cf_daily_tasks t on t.user_id=m.user_id and t.day=d.day::date
  on conflict(user_id,day) do nothing;
  get diagnostics queued=row_count;
  return queued;
end $$;

create function public.cf_daily_review_claim() returns jsonb
language plpgsql security definer set search_path='' as $$
declare job public.cf_daily_review_queue%rowtype; task public.cf_daily_tasks%rowtype;
begin
  select * into job from public.cf_daily_review_queue where status='queued'
  order by day,user_id limit 1 for update skip locked;
  if not found then return null; end if;
  update public.cf_daily_review_queue set status='processing' where user_id=job.user_id and day=job.day;
  select * into task from public.cf_daily_tasks where user_id=job.user_id and day=job.day;
  return jsonb_build_object('user_id',job.user_id,'day',job.day,'sleep',task.sleep,
    'photos',task.meal_photos,'meal_notes',task.meal_notes,'activity',task.activity,'condition',task.condition);
end $$;

revoke all on function public.cf_daily_task_read(date),public.cf_daily_task_save(date,numeric,text[],text,text,text),
  public.cf_daily_review_enqueue(),public.cf_daily_review_claim() from public,anon,authenticated;
grant execute on function public.cf_daily_task_read(date),public.cf_daily_task_save(date,numeric,text[],text,text,text) to authenticated;
grant execute on function public.cf_daily_review_enqueue(),public.cf_daily_review_claim() to service_role;

commit;
