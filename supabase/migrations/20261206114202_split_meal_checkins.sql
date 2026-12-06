begin;

alter table public.cf_daily_task_settings add column split_day date not null
  default ((statement_timestamp() at time zone 'Asia/Shanghai')::date);
alter table public.cf_daily_tasks
  add column meal_entries jsonb not null default '{}' check (jsonb_typeof(meal_entries)='object'),
  add column weight_photos text[] not null default '{}' check (cardinality(weight_photos)<=3),
  add column period text check (period in ('on','off'));

create function public.cf_missing_meals(p_entries jsonb) returns text[]
language sql immutable set search_path='' as $$
 select array(select k from unnest(array['breakfast','lunch','dinner']) k
   where p_entries->k->'skipped' is distinct from 'true'::jsonb
     and coalesce(jsonb_array_length(p_entries->k->'photos'),0)=0)
$$;
revoke all on function public.cf_missing_meals(jsonb) from public,anon,authenticated;

create function public.cf_split_daily_missing(p_sleep numeric,p_entries jsonb,p_weight text[]) returns text[]
language sql immutable set search_path='' as $$
 select array_remove(array[
  case when p_sleep is null then 'sleep' end,
  case when cardinality(public.cf_missing_meals(p_entries))>0 then 'meals' end,
  case when coalesce(cardinality(p_weight),0)=0 then 'weight' end
 ],null)
$$;
revoke all on function public.cf_split_daily_missing(numeric,jsonb,text[]) from public,anon,authenticated;

create function public.cf_daily_task_save_v2(p_day date,p_sleep numeric,p_entries jsonb,p_weight text[],p_activity text,p_period text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); own_role text; local_time timestamp; first_day date; meal text; item jsonb;
  photos text[]; path text;
begin
  select role into own_role from public.cf_members where user_id=u;
  if own_role is null then raise exception 'member required' using errcode='42501'; end if;
  if p_period is not null and (own_role<>'女方' or p_period not in ('on','off')) then
    raise exception 'invalid private cycle status' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(61061195);
  local_time:=clock_timestamp() at time zone 'Asia/Shanghai';
  select start_day into first_day from public.cf_daily_task_settings where id;
  if first_day is null or p_day is distinct from local_time::date or p_day<first_day or local_time::time>=time '23:00' then
    raise exception 'daily submission closed' using errcode='22023';
  end if;
  if p_entries is null or jsonb_typeof(p_entries)<>'object' or
      (select array_agg(k order by k) from jsonb_object_keys(p_entries) k) is distinct from array['breakfast','dinner','lunch'] then
    raise exception 'invalid meal records' using errcode='22023';
  end if;
  foreach meal in array array['breakfast','lunch','dinner','weight'] loop
    if meal='weight' then photos:=p_weight;
    else
      item:=p_entries->meal;
      if jsonb_typeof(item) is distinct from 'object'
        or (select array_agg(k order by k) from jsonb_object_keys(item-'skipped') k) is distinct from array['notes','photos']
        or jsonb_typeof(item->'photos') is distinct from 'array'
        or jsonb_typeof(item->'notes') is distinct from 'string'
        or (item ? 'skipped' and jsonb_typeof(item->'skipped') is distinct from 'boolean')
        or length(item->>'notes')>400 then
        raise exception 'invalid meal record' using errcode='22023';
      end if;
      photos:=array(select jsonb_array_elements_text(item->'photos'));
    end if;
    if photos is null or cardinality(photos)>3 or cardinality(photos)<>(select count(distinct a) from unnest(photos) a) then
      raise exception 'invalid photo list' using errcode='22023';
    end if;
    foreach path in array photos loop
      if split_part(path,'/',1)<>u::text or split_part(path,'/',2)<>p_day::text or split_part(path,'/',3)<>meal
        or not exists(select 1 from storage.objects where bucket_id='cf-meal-photos' and name=path) then
        raise exception 'invalid photo reference' using errcode='22023';
      end if;
    end loop;
  end loop;
  insert into public.cf_daily_tasks(user_id,day,sleep,meal_entries,weight_photos,activity,period)
  values(u,p_day,p_sleep,p_entries,p_weight,coalesce(p_activity,''),p_period)
  on conflict(user_id,day) do update set sleep=excluded.sleep,meal_entries=excluded.meal_entries,
    weight_photos=excluded.weight_photos,activity=excluded.activity,period=excluded.period;
  return public.cf_daily_task_read();
end $$;
revoke all on function public.cf_daily_task_save_v2(date,numeric,jsonb,text[],text,text) from public,anon,authenticated;
grant execute on function public.cf_daily_task_save_v2(date,numeric,jsonb,text[],text,text) to authenticated;
revoke execute on function public.cf_daily_task_save(date,numeric,text[],text,text,text) from authenticated;

create or replace function public.cf_daily_task_read(p_month date default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  u uuid:=auth.uid(); own_role text; today date; cutoff boolean; first_day date; split_start date; month_start date;
  task public.cf_daily_tasks%rowtype; review public.cf_daily_review_queue%rowtype; summary jsonb; progress jsonb;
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
  select start_day,split_day into first_day,split_start from public.cf_daily_task_settings where id;
  select * into task from public.cf_daily_tasks where user_id=u and day=today;
  select * into review from public.cf_daily_review_queue where user_id=u and day=today;
  select coalesce(jsonb_object_agg(m.role,3-cardinality(public.cf_split_daily_missing(t.sleep,t.meal_entries,t.weight_photos))),'{}'::jsonb)
  into progress
  from public.cf_members m
  left join public.cf_daily_tasks t on t.user_id=m.user_id and t.day=today;
  select coalesce(jsonb_agg(jsonb_build_object('member',m.role,'amount',coalesce(s.amount,0),
    'missingCount',coalesce(s.amount,0)/10,'days',coalesce(s.days,'[]'::jsonb)) order by m.role),'[]'::jsonb)
  into summary
  from public.cf_members m
  cross join lateral (
    select sum(cardinality(k.missing)*10) as amount,
      jsonb_agg(jsonb_build_object('day',d.day,'missing',k.missing,'missingMeals',case when d.day::date>=split_start then public.cf_missing_meals(t.meal_entries) else array[]::text[] end,'amount',cardinality(k.missing)*10) order by d.day) as days
    from generate_series(greatest(month_start,first_day)::timestamp,
      least((month_start+interval '1 month -1 day')::date,today-case when cutoff then 0 else 1 end)::timestamp,interval '1 day') d(day)
    left join public.cf_daily_tasks t on t.day=d.day::date and t.user_id=m.user_id
    cross join lateral (select case when d.day::date<split_start then public.cf_daily_missing(t.sleep,t.meal_photos,t.condition) else public.cf_split_daily_missing(t.sleep,t.meal_entries,t.weight_photos) end as missing) k
    where first_day is not null and cardinality(k.missing)>0
  ) s;
  return jsonb_build_object('enabled',first_day is not null and today>=first_day,'day',today,'afterCutoff',cutoff,'member',own_role,
    'tasks',jsonb_build_object('sleep',task.sleep,'meals',coalesce(task.meal_entries,'{}'::jsonb),'weightPhotos',coalesce(task.weight_photos,'{}'::text[]),'condition',task.condition,'activity',coalesce(task.activity,''),'period',case when own_role='女方' then task.period else null end),
    'month',to_char(month_start,'YYYY-MM'),'summaries',summary,'todayProgress',progress,
    'review',jsonb_build_object('status',coalesce(review.status,case when cutoff then 'pending' else 'scheduled' end),'report',review.report));
end $$;
create or replace function public.cf_daily_review_enqueue() returns integer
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
      and cardinality(public.cf_missing_meals(t.meal_entries))=3
      and not exists(select 1 from jsonb_each(t.meal_entries) meal where btrim(meal.value->>'notes')<>'')
      and coalesce(cardinality(t.weight_photos),0)=0 and coalesce(t.meal_notes,'')='' and coalesce(t.activity,'')='' then 'insufficient' else 'queued' end
  from public.cf_members m
  cross join generate_series(first_day::timestamp,(local_time::date-case when local_time::time>=time '23:00' then 0 else 1 end)::timestamp,interval '1 day') d(day)
  left join public.cf_daily_tasks t on t.user_id=m.user_id and t.day=d.day::date
  on conflict(user_id,day) do nothing;
  get diagnostics queued=row_count;
  return queued;
end $$;
create or replace function public.cf_daily_review_claim() returns jsonb
language plpgsql security definer set search_path='' as $$
declare job public.cf_daily_review_queue%rowtype; task public.cf_daily_tasks%rowtype;
begin
  select * into job from public.cf_daily_review_queue where status='queued'
  order by day,user_id limit 1 for update skip locked;
  if not found then return null; end if;
  update public.cf_daily_review_queue set status='processing' where user_id=job.user_id and day=job.day;
  select * into task from public.cf_daily_tasks where user_id=job.user_id and day=job.day;
  return jsonb_build_object('user_id',job.user_id,'day',job.day,'sleep',task.sleep,
    'meals',task.meal_entries,'weight_photos',task.weight_photos,'photos',task.meal_photos,'meal_notes',task.meal_notes,'activity',task.activity,'condition',task.condition);
end $$;

commit;
