begin;
create or replace function public.cf_daily_task_save_v2_before_cleanup(p_day date,p_sleep numeric,p_entries jsonb,p_weight text[],p_activity text,p_period text) returns jsonb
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
  if jsonb_typeof(p_entries)='object' and not (p_entries ? 'snack') then
    p_entries:=p_entries||jsonb_build_object('snack',coalesce((select meal_entries->'snack' from public.cf_daily_tasks where user_id=u and day=p_day),'{"photos":[],"notes":"","skipped":false}'::jsonb));
  end if;
  if p_entries is null or jsonb_typeof(p_entries)<>'object' or
      (select array_agg(k order by k) from jsonb_object_keys(p_entries) k) is distinct from array['breakfast','dinner','lunch','snack'] then
    raise exception 'invalid meal records' using errcode='22023';
  end if;
  foreach meal in array array['breakfast','lunch','dinner','snack','weight'] loop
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
      if meal='snack' and item->'skipped'='true'::jsonb then raise exception 'optional snack cannot be skipped' using errcode='22023';end if;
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
revoke all on function public.cf_daily_task_save_v2_before_cleanup(date,numeric,jsonb,text[],text,text) from public,anon,authenticated;
create or replace function public.cf_daily_photo_remove(p_day date,p_kind text,p_path text,p_expected text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();t public.cf_daily_tasks%rowtype;paths text[];stamp timestamp:=clock_timestamp() at time zone 'Asia/Shanghai';
begin
 if u is null or not exists(select 1 from public.cf_members where user_id=u) then raise exception 'member required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(61061195);
 if p_day is distinct from stamp::date or stamp::time>=time '23:00' or p_kind is null or p_kind not in ('breakfast','lunch','dinner','snack','weight') then raise exception 'submission closed' using errcode='22023';end if;
 select * into t from public.cf_daily_tasks where user_id=u and day=p_day for update;
 paths:=case when p_kind='weight' then t.weight_photos else array(select jsonb_array_elements_text(t.meal_entries->p_kind->'photos')) end;
 if paths is distinct from p_expected or not coalesce(p_path=any(paths),false) then raise exception 'photo changed' using errcode='40001';end if;
 if split_part(p_path,'/',1)<>u::text then raise exception 'owner required' using errcode='42501';end if;
 if p_kind='weight' then update public.cf_daily_tasks set weight_photos=array_remove(paths,p_path) where user_id=u and day=p_day;
 else update public.cf_daily_tasks set meal_entries=jsonb_set(meal_entries,array[p_kind,'photos'],to_jsonb(array_remove(paths,p_path))) where user_id=u and day=p_day;end if;
 insert into public.cf_daily_photo_cleanup(path,user_id) values(p_path,u) on conflict do nothing;
 return public.cf_daily_task_read();
end $$;
revoke all on function public.cf_daily_photo_remove(date,text,text,text[]) from public,anon;
grant execute on function public.cf_daily_photo_remove(date,text,text,text[]) to authenticated;
create function public.cf_pair_management_day(p_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.cf_members where user_id=auth.uid()) then raise exception 'member required' using errcode='42501';end if;
 if p_day is null or p_day<date '2026-12-07' or p_day>(statement_timestamp() at time zone 'Asia/Shanghai')::date then raise exception 'invalid day' using errcode='22023';end if;
 return jsonb_build_object('day',p_day,'members',(select jsonb_agg(jsonb_build_object('member',m.role,'mine',m.user_id=auth.uid(),'revision',coalesce(e.revision,0),'answers',coalesce(e.answers,'{}'::jsonb),'report',public.cf_management_report(coalesce(e.answers,'{}'::jsonb))) order by m.role) from public.cf_members m left join public.cf_management_evidence e on e.user_id=m.user_id and e.day=p_day));
end $$;
revoke all on function public.cf_pair_management_day(date) from public,anon;
grant execute on function public.cf_pair_management_day(date) to authenticated;
commit;
