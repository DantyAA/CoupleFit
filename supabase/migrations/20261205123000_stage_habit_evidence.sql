-- Add read-only classification of already credited habits; existing eligibility is unchanged.
begin;
create function public.cf_stage_habit_evidence(p_user uuid,p_start date,p_end date) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('rule_version',1,
    'recorded_days',count(distinct day),
    'meal_days',count(*) filter(where kind='meal'),
    'movement_days',count(*) filter(where kind='movement'),
    'rest_days',count(*) filter(where kind='rest'),
    'sleep_days',count(*) filter(where kind='sleep'))
  from public.cf_daily_credits
  where user_id=p_user and day between p_start and p_end
    and kind in ('meal','movement','rest','sleep')
$$;
revoke all on function public.cf_stage_habit_evidence(uuid,date,date) from public,anon,authenticated;

create or replace function public.cf_stage_assess(p_user uuid,p_start date,p_day date) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare g public.cf_stage_goals%rowtype; care integer; rest integer; special integer;
  metrics jsonb; available boolean; joint jsonb;
begin
  if p_start is null or p_day is null or p_start<date '2026-12-02' or p_start>=p_day
     or (p_start-date '2026-12-02')%14<>0 or p_day-p_start<14 then
    raise exception 'completed aligned stage required' using errcode='22023';
  end if;
  select * into g from public.cf_stage_goals where user_id=p_user and stage_start=p_start order by version desc limit 1;
  select count(*) filter(where n>=2 or recovery),count(*) filter(where recovery) into care,rest
    from (select count(*) n,bool_or(kind='rest') recovery from public.cf_daily_credits
      where user_id=p_user and day between p_start and p_start+13 and kind<>'measurement' group by day) d;
  select count(*) into special from public.cf_records where user_id=p_user
    and day between p_start and p_start+13 and (period or unwell);
  -- One row per member/date is the existing cf_records primary key.
  -- These are measurement-quality bounds matching the local display, not safety criteria.
  with metric_names(name,lo,hi) as (values ('weight',1,600),('fat',1,75),('muscle',1,300),('water',1,100),('sleep',0,24)),
  samples as (
    select r.day,m.name,v.val from public.cf_records r cross join metric_names m
    cross join lateral (select case m.name when 'weight' then r.weight when 'fat' then r.fat
      when 'muscle' then r.muscle when 'water' then r.water when 'sleep' then r.sleep end as val) v
    where r.user_id=p_user and r.day between p_start and p_start+13
      and not coalesce(r.period,false) and not coalesce(r.unwell,false) and v.val between m.lo and m.hi
  ), counts as (
    select m.name,count(s.val) filter(where s.day<p_start+7) prior_n,count(s.val) filter(where s.day>=p_start+7) recent_n,
      percentile_cont(0.5) within group(order by s.val::double precision) filter(where s.day<p_start+7) prior,
      percentile_cont(0.5) within group(order by s.val::double precision) filter(where s.day>=p_start+7) recent
    from metric_names m left join samples s on s.name=m.name group by m.name
  )
  select jsonb_object_agg(name,jsonb_build_object('prior_n',prior_n,'recent_n',recent_n,
    'prior',case when prior_n>=3 and recent_n>=3 then prior end,
    'recent',case when prior_n>=3 and recent_n>=3 then recent end,
    'delta',case when prior_n>=3 and recent_n>=3 then recent-prior end)),
    bool_and(prior_n>=3 and recent_n>=3) filter(where name in ('weight','fat','muscle'))
    into metrics,available from counts;

  -- Same-day composition observations. Weight is stored in jin, muscle in kg.
  -- Single-metric medians above remain independent; no cross-date imputation.
  with candidates as (
    select day,weight,fat,muscle,water,weight/2*fat/100 as fat_mass
    from public.cf_records
    where user_id=p_user and day between p_start and p_start+13
      and not coalesce(period,false) and not coalesce(unwell,false)
      and weight between 1 and 600 and fat between 1 and 75 and muscle between 1 and 300
  ), checked as (
    select *,muscle+fat_mass<=weight/2 as consistent from candidates
  ), coverage as (
    select count(*) filter(where consistent and day<p_start+7) as prior_n,
           count(*) filter(where consistent and day>=p_start+7) as recent_n,
           count(*) filter(where not consistent) as inconsistent
    from checked
  ), names(name) as (values ('weight'),('fat'),('muscle'),('fatMass')),
  observations as (
    select c.day,n.name,case n.name when 'weight' then c.weight when 'fat' then c.fat
      when 'muscle' then c.muscle else c.fat_mass end as val
    from checked c cross join names n where c.consistent
  ), medians as (
    select n.name,
      percentile_cont(0.5) within group(order by o.val::double precision) filter(where o.day<p_start+7) as prior,
      percentile_cont(0.5) within group(order by o.val::double precision) filter(where o.day>=p_start+7) as recent,
      min(o.val) filter(where o.day<p_start+7) as prior_min,
      max(o.val) filter(where o.day<p_start+7) as prior_max,
      min(o.val) filter(where o.day>=p_start+7) as recent_min,
      max(o.val) filter(where o.day>=p_start+7) as recent_max
    from names n left join observations o on o.name=n.name group by n.name
  ), water_samples as (
    select count(*) filter(where day<p_start+7) as prior_n,
      count(*) filter(where day>=p_start+7) as recent_n,
      percentile_cont(0.5) within group(order by water::double precision) filter(where day<p_start+7) as prior,
      percentile_cont(0.5) within group(order by water::double precision) filter(where day>=p_start+7) as recent
    from checked where consistent and water between 1 and 100
  )
  select jsonb_build_object('rule_version',1,'prior_n',c.prior_n,'recent_n',c.recent_n,
    'inconsistent',c.inconsistent,'ready',c.prior_n>=3 and c.recent_n>=3,
    'metrics',case when c.prior_n>=3 and c.recent_n>=3 then
      (select jsonb_object_agg(name,jsonb_build_object('prior',prior,'recent',recent,'delta',recent-prior)) from medians)
      else '{}'::jsonb end)
    || case when c.prior_n>=3 and c.recent_n>=3 then jsonb_build_object(
      'spread',(select jsonb_object_agg(name,jsonb_build_object(
        'prior',jsonb_build_object('min',prior_min,'max',prior_max),
        'recent',jsonb_build_object('min',recent_min,'max',recent_max),
        'overlap',prior_min<=recent_max and recent_min<=prior_max))
        from medians where name in ('fatMass','muscle')),
      'water',(select jsonb_build_object('prior_n',prior_n,'recent_n',recent_n,
        'prior',case when prior_n>=3 and recent_n>=3 then prior end,
        'recent',case when prior_n>=3 and recent_n>=3 then recent end) from water_samples))
      else '{}'::jsonb end
  into joint from coverage c;

  return jsonb_build_object('stage_start',p_start,'stage_end',p_start+13,'goal_mode',coalesce(g.mode,'observe'),
    'goal_target',coalesce(g.target,7),'goal_version',coalesce(g.version,0),'care_days',care,'rest_days',rest,
    'met',care>=coalesce(g.target,7),'special_days',special,'trend_available',available and special=0 and (joint->>'ready')::boolean and (joint->>'inconsistent')::integer=0,
    'metrics',metrics,'joint',joint,'rule_version',1,
    'habit_evidence',public.cf_stage_habit_evidence(p_user,p_start,p_start+13));
end $$;
revoke all on function public.cf_stage_assess(uuid,date,date) from public,anon,authenticated;

create or replace function public.cf_current_stage_progress_at(p_user uuid,p_day date) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare s date; g public.cf_stage_goals%rowtype; care integer; rest integer;
begin
  if p_day is null then raise exception 'day required' using errcode='22023'; end if;
  if p_day<date '2026-12-02' then return null; end if;
  s:=date '2026-12-02'+((p_day-date '2026-12-02')/14)*14;
  select * into g from public.cf_stage_goals
    where user_id=p_user and stage_start=s order by version desc limit 1;
  -- Same non-measurement slot and recovery rule as cf_stage_assess.
  select count(*) filter(where n>=2 or recovery), count(*) filter(where recovery)
    into care,rest
    from (select count(*) n,bool_or(kind='rest') recovery
      from public.cf_daily_credits
      where user_id=p_user and day between s and p_day and kind<>'measurement'
      group by day) d;
  return jsonb_build_object('stage_start',s,'stage_end',s+13,
    'elapsed_days',p_day-s+1,'goal_mode',coalesce(g.mode,'observe'),
    'goal_target',coalesce(g.target,7),'goal_version',coalesce(g.version,0),
    'care_days',care,'rest_days',rest,'met',care>=coalesce(g.target,7),
    'habit_evidence',public.cf_stage_habit_evidence(p_user,s,p_day));
end $$;
revoke all on function public.cf_current_stage_progress_at(uuid,date) from public,anon,authenticated;

commit;
