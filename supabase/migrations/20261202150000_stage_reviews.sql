-- Additive stage goal revisions, trend review and one fixed care token per completed stage.
-- Trends are observations, not clinical thresholds or body-change based rewards.
-- UTC until a household timezone policy is configured. No legacy import or production rollout.
begin;
create table public.cf_stage_goals (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  stage_start date not null check(stage_start>=date '2026-12-02' and (stage_start-date '2026-12-02')%14=0),
  version integer not null check(version>0),
  mode text not null check(mode in ('observe','maintain','recover')),
  target integer not null check(target between 1 and 14),
  created_at timestamptz not null default now(),
  primary key(user_id,stage_start,version)
);
create table public.cf_stage_reviews (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  stage_start date not null check(stage_start>=date '2026-12-02' and (stage_start-date '2026-12-02')%14=0),
  action text not null check(action in ('continue','adjust','recover','consult')),
  report jsonb not null,
  reviewed_at timestamptz not null default now(),
  awarded_at timestamptz,
  primary key(user_id,stage_start)
);
alter table public.cf_stage_goals enable row level security;
alter table public.cf_stage_reviews enable row level security;
revoke all on public.cf_stage_goals,public.cf_stage_reviews from public,anon,authenticated;
grant select on public.cf_stage_goals,public.cf_stage_reviews to authenticated;
create policy cf_stage_goals_own on public.cf_stage_goals for select to authenticated using(user_id=(select auth.uid()));
create policy cf_stage_reviews_own on public.cf_stage_reviews for select to authenticated using(user_id=(select auth.uid()));

-- Private clock-parameterized functions are testable using an isolated database owner;
-- authenticated clients can only call wrappers that derive identity/day on the server.
create function public.cf_stage_save_goal_at(p_mode text,p_target integer,p_day date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); s date; g public.cf_stage_goals%rowtype;
begin
  if p_day is null or p_day<date '2026-12-02' or p_mode is null or p_mode not in ('observe','maintain','recover')
    or p_target is null or p_target not between 1 and 14 then
    raise exception 'invalid stage goal' using errcode='22023';
  end if;
  s:=date '2026-12-02'+((p_day-date '2026-12-02')/14)*14;
  select * into g from public.cf_stage_goals where user_id=u and stage_start=s order by version desc limit 1;
  if not found or (g.mode,g.target) is distinct from (p_mode,p_target) then
    insert into public.cf_stage_goals(user_id,stage_start,version,mode,target)
      values(u,s,coalesce(g.version,0)+1,p_mode,p_target) returning * into g;
  end if;
  return to_jsonb(g);
end $$;

create function public.cf_stage_assess(p_user uuid,p_start date,p_day date) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare g public.cf_stage_goals%rowtype; care integer; rest integer; special integer;
  metrics jsonb; available boolean;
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
  return jsonb_build_object('stage_start',p_start,'stage_end',p_start+13,'goal_mode',coalesce(g.mode,'observe'),
    'goal_target',coalesce(g.target,7),'goal_version',coalesce(g.version,0),'care_days',care,'rest_days',rest,
    'met',care>=coalesce(g.target,7),'special_days',special,'trend_available',available and special=0,
    'metrics',metrics,'rule_version',1);
end $$;

create function public.cf_stage_review_at(p_start date,p_action text,p_day date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); report jsonb; eligible boolean; was_awarded boolean; a public.cf_stage_reviews%rowtype;
begin
  if p_action is null or p_action not in ('continue','adjust','recover','consult') then
    raise exception 'invalid review action' using errcode='22023';
  end if;
  report:=public.cf_stage_assess(u,p_start,p_day);
  eligible:=(report->>'met')::boolean or (p_action='recover' and (report->>'rest_days')::int>0);
  select awarded_at is not null into was_awarded from public.cf_stage_reviews where user_id=u and stage_start=p_start;
  insert into public.cf_stage_reviews as existing(user_id,stage_start,action,report,awarded_at)
    values(u,p_start,p_action,report,case when eligible then now() end)
    on conflict(user_id,stage_start) do update set action=excluded.action,report=excluded.report,
      reviewed_at=now(),awarded_at=coalesce(existing.awarded_at,excluded.awarded_at)
    returning * into a;
  return jsonb_build_object('review',to_jsonb(a),'new_tokens',case when eligible and not coalesce(was_awarded,false) then 1 else 0 end);
end $$;

create function public.cf_save_stage_goal(p_mode text,p_target integer) returns jsonb
language sql security definer set search_path='' as $$
  select public.cf_stage_save_goal_at(p_mode,p_target,(statement_timestamp() at time zone 'UTC')::date)
$$;
create function public.cf_stage_report(p_start date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  return public.cf_stage_assess(u,p_start,(statement_timestamp() at time zone 'UTC')::date);
end $$;
create function public.cf_review_stage(p_start date,p_action text) returns jsonb
language sql security definer set search_path='' as $$
  select public.cf_stage_review_at(p_start,p_action,(statement_timestamp() at time zone 'UTC')::date)
$$;

-- A single source of truth for both cumulative care and fixed stage awards.
create function public.cf_care_earned(p_user uuid) returns bigint
language sql stable security invoker set search_path='' as $$
  select (select count(*) from public.cf_care_milestones where user_id=p_user)
       +(select count(*) from public.cf_stage_reviews where user_id=p_user and awarded_at is not null)
$$;
create or replace function public.cf_redeem_care_keepsake(p_species text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); balance bigint;
begin
  if not exists(select 1 from public.cf_game_pets where user_id=u and species=p_species) then
    raise exception 'owned pet required' using errcode='42501';
  end if;
  if exists(select 1 from public.cf_care_keepsakes where user_id=u and species=p_species) then
    return jsonb_build_object('inserted',false,'species',p_species,'keepsake',true);
  end if;
  select public.cf_care_earned(u)
       -(select count(*) from public.cf_care_keepsakes where user_id=u) into balance;
  if balance<1 then raise exception 'insufficient care tokens' using errcode='22023'; end if;
  insert into public.cf_care_keepsakes(user_id,species) values(u,p_species);
  return jsonb_build_object('inserted',true,'species',p_species,'keepsake',true);
end $$;

-- Read-only snapshot, membership checked. All rows are scoped to auth.uid().
create or replace function public.cf_care_wallet() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); days integer; earned bigint; spent bigint;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  days:=public.cf_care_days(u);
  earned:=public.cf_care_earned(u);
  select count(*) into spent from public.cf_care_keepsakes where user_id=u;
  return jsonb_build_object('care_days',days,'tokens',earned-spent,'earned',earned,'spent',spent,
    'keepsakes',coalesce((select jsonb_agg(species order by species) from public.cf_care_keepsakes where user_id=u),'[]'::jsonb));
end $$;

revoke all on function public.cf_stage_save_goal_at(text,integer,date),public.cf_stage_assess(uuid,date,date),
  public.cf_stage_review_at(date,text,date),public.cf_care_earned(uuid) from public,anon,authenticated;
revoke all on function public.cf_save_stage_goal(text,integer),public.cf_stage_report(date),public.cf_review_stage(date,text) from public,anon,authenticated;
grant execute on function public.cf_save_stage_goal(text,integer),public.cf_stage_report(date),public.cf_review_stage(date,text) to authenticated;
commit;
