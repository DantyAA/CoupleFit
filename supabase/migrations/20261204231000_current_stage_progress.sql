-- Read-only current-stage habit progress. No reward, medical scoring or legacy import.
begin;
create function public.cf_current_stage_progress_at(p_user uuid,p_day date) returns jsonb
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
    'care_days',care,'rest_days',rest,'met',care>=coalesce(g.target,7));
end $$;
revoke all on function public.cf_current_stage_progress_at(uuid,date) from public,anon,authenticated;

create function public.cf_current_stage_progress() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); d date:=(statement_timestamp() at time zone 'UTC')::date;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  return jsonb_build_object('rule_version',1,'server_day',d,
    'stage',public.cf_current_stage_progress_at(u,d));
end $$;
revoke all on function public.cf_current_stage_progress() from public,anon,authenticated;
grant execute on function public.cf_current_stage_progress() to authenticated;
commit;
