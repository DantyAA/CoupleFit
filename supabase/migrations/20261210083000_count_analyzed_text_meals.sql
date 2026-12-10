begin;
create function public.cf_meals_with_calories(p_user uuid,p_day date,p_entries jsonb) returns jsonb
language sql stable set search_path='' as $$
  select coalesce(jsonb_object_agg(k,case when f.kind is null then v - 'caloriesReady'
    else (v - 'caloriesReady') || '{"caloriesReady":true}'::jsonb end),'{}'::jsonb)
  from jsonb_each(coalesce(p_entries,'{}'::jsonb)) as e(k,v)
  left join public.cf_meal_feedback f on f.user_id=p_user and f.day=p_day and f.kind=k
    and f.status='ready' and f.source_hash=md5(v::text)
    and nullif(btrim(v->>'notes'),'') is not null
    and jsonb_typeof(f.result->'minKcal')='number' and jsonb_typeof(f.result->'maxKcal')='number'
    and (f.result->'minKcal') >= '0'::jsonb and (f.result->'maxKcal') >= (f.result->'minKcal')
$$;
revoke all on function public.cf_meals_with_calories(uuid,date,jsonb) from public,anon,authenticated;

create or replace function public.cf_missing_meals(p_entries jsonb) returns text[]
language sql immutable set search_path='' as $$
 select array(select k from unnest(array['breakfast','lunch','dinner']) k
   where p_entries->k->'skipped' is distinct from 'true'::jsonb
     and p_entries->k->'caloriesReady' is distinct from 'true'::jsonb
     and coalesce(jsonb_array_length(p_entries->k->'photos'),0)=0)
$$;

do $$
declare signature regprocedure; definition text; patched text;
begin
 foreach signature in array array['public.cf_daily_task_read_before_reports(date)'::regprocedure,
  'public.cf_daily_task_read_before_sleep(date)'::regprocedure,
  'public.cf_daily_report_finish(uuid,date,uuid,jsonb,integer,integer,text)'::regprocedure] loop
  definition := pg_get_functiondef(signature);
  patched := replace(definition,'cf_missing_meals(t.meal_entries)','cf_missing_meals(public.cf_meals_with_calories(t.user_id,t.day,t.meal_entries))');
  patched := replace(patched,'cf_split_daily_missing(t.sleep,t.meal_entries,t.weight_photos)',
    'cf_split_daily_missing(t.sleep,public.cf_meals_with_calories(t.user_id,t.day,t.meal_entries),t.weight_photos)');
  if signature='public.cf_daily_task_read_before_reports(date)'::regprocedure then
   patched := replace(patched,'coalesce(task.meal_entries,''{}''::jsonb)','public.cf_meals_with_calories(task.user_id,task.day,task.meal_entries)');
  end if;
  if patched=definition then raise exception 'Missing completion rules in %',signature; end if;
  execute patched;
 end loop;
end $$;

create function public.cf_reconcile_text_meal_reports(p_user uuid,p_day date) returns void
language sql set search_path='' as $$
 with eligible as (
  select r.user_id,r.day,r.missing,
    array(select k from unnest(r.missing_meals) k where (e.entries->k->'caloriesReady') is distinct from 'true'::jsonb) as meals
  from public.cf_daily_reports r join public.cf_daily_tasks t using(user_id,day)
  cross join lateral (select public.cf_meals_with_calories(t.user_id,t.day,t.meal_entries) entries) e
  where (p_user is null or r.user_id=p_user) and (p_day is null or r.day=p_day)
    and 'meals'=any(r.missing) and cardinality(r.missing_meals)>0
 ), corrected as (
  select user_id,day,meals,case when cardinality(meals)=0 then array_remove(missing,'meals') else missing end missing
  from eligible
 )
 update public.cf_daily_reports r set missing_meals=c.meals,missing=c.missing,amount=cardinality(c.missing)*10
 from corrected c where (r.user_id,r.day)=(c.user_id,c.day) and r.missing_meals is distinct from c.meals
$$;
revoke all on function public.cf_reconcile_text_meal_reports(uuid,date) from public,anon,authenticated;

create function public.cf_reconcile_ready_meal() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform public.cf_reconcile_text_meal_reports(new.user_id,new.day);
 return new;
end $$;
revoke all on function public.cf_reconcile_ready_meal() from public,anon,authenticated;

create trigger cf_reconcile_ready_meal after insert or update of status,result on public.cf_meal_feedback
for each row when (new.status='ready') execute function public.cf_reconcile_ready_meal();
select public.cf_reconcile_text_meal_reports(null,null);
commit;
