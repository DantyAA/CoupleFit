begin;

create or replace function public.cf_daily_task_read(p_month date default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  u uuid:=auth.uid(); own_role text; today date; cutoff boolean; first_day date; split_start date; month_start date;
  task public.cf_daily_tasks%rowtype; summary jsonb; progress jsonb;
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
    'month',to_char(month_start,'YYYY-MM'),'summaries',summary ,'todayProgress',progress);
end $$;

drop function public.cf_daily_review_enqueue();
drop function public.cf_daily_review_claim();
revoke select,update on public.cf_daily_review_queue from service_role;

create table public.cf_member_invites (
  role text primary key check (role in ('男方','女方')),
  email text unique not null check (email=lower(btrim(email)) and email<>''),
  code_hash bytea not null check (octet_length(code_hash)=32)
);
alter table public.cf_member_invites enable row level security;
revoke all on public.cf_member_invites from public,anon,authenticated;
grant select,insert,update,delete on public.cf_member_invites to service_role;

create function public.cf_bind_daily_member(p_role text,p_invite text) returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); own_role text; account_email text;
begin
  if u is null then raise exception 'sign in required' using errcode='42501'; end if;
  if p_role not in ('男方','女方') or p_role is null or length(coalesce(p_invite,'')) not between 16 and 128 then
    raise exception 'invalid invitation' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(61061196);
  select m.role into own_role from public.cf_members m where m.user_id=u;
  if own_role is not null then return own_role; end if;
  select lower(btrim(a.email)) into account_email from auth.users a where a.id=u and a.email_confirmed_at is not null;
  if account_email is null or not exists (
    select 1 from public.cf_member_invites i where i.role=p_role and i.email=account_email
      and i.code_hash=sha256(convert_to(p_invite,'UTF8'))
  ) or exists (select 1 from public.cf_members m where m.role=p_role) then
    raise exception 'invalid invitation' using errcode='42501';
  end if;
  insert into public.cf_members(user_id,role) values(u,p_role);
  delete from public.cf_member_invites where role=p_role;
  if (select count(*) from public.cf_members where role in ('男方','女方'))=2 then
    insert into public.cf_daily_task_settings(start_day) values ((statement_timestamp() at time zone 'Asia/Shanghai')::date)
    on conflict(id) do nothing;
  end if;
  return p_role;
end $$;
revoke all on function public.cf_bind_daily_member(text,text) from public,anon,authenticated;
grant execute on function public.cf_bind_daily_member(text,text) to authenticated;

insert into public.cf_daily_task_settings(start_day)
select (statement_timestamp() at time zone 'Asia/Shanghai')::date
where (select count(*) from public.cf_members where role in ('男方','女方'))=2
on conflict(id) do nothing;

create function public.cf_daily_pair_records(p_month date) returns jsonb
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
      'day',t.day,'member',m.role,'sleep',t.sleep,'meals',t.meal_entries,'weightPhotos',t.weight_photos,
      'legacyMealPhotos',t.meal_photos,'legacyMealNotes',t.meal_notes,'activity',t.activity,'period',t.period
    ) order by t.day desc,m.role)
    from public.cf_daily_tasks t join public.cf_members m on m.user_id=t.user_id
    where t.day>=p_month and t.day<p_month+interval '1 month' and m.role in ('男方','女方')
  ),'[]'::jsonb);
end $$;
revoke all on function public.cf_daily_pair_records(date) from public,anon,authenticated;
grant execute on function public.cf_daily_pair_records(date) to authenticated;

create function public.cf_daily_pair_can_view_photo(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.cf_members m where m.user_id=(select auth.uid()) and m.role in ('男方','女方'))
 and exists (
   select 1 from public.cf_daily_tasks t
   join public.cf_members m on m.user_id=t.user_id
   where m.role in ('男方','女方') and t.user_id::text=split_part(p_name,'/',1) and t.day::text=split_part(p_name,'/',2)
    and (p_name=any(t.weight_photos) or p_name=any(t.meal_photos)
      or exists(select 1 from jsonb_each(t.meal_entries) e where (e.value->'photos') ? p_name))
 )
$$;
revoke all on function public.cf_daily_pair_can_view_photo(text) from public,anon,authenticated;
grant execute on function public.cf_daily_pair_can_view_photo(text) to authenticated;
create policy cf_daily_pair_saved_photo_read on storage.objects for select to authenticated
using (bucket_id='cf-meal-photos' and public.cf_daily_pair_can_view_photo(name));

commit;
