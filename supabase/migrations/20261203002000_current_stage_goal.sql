-- Current personal stage goal and optimistic version protection. No reward changes.
begin;
create or replace function public.cf_game_snapshot() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare w jsonb; c jsonb; pets jsonb; daily jsonb; available bigint; s date; g public.cf_stage_goals%rowtype; goal jsonb;
begin
  -- cf_care_wallet verifies authenticated membership and scopes data to auth.uid().
  c:=public.cf_care_wallet();
  w:=public.cf_game_wallet();
  select coalesce(jsonb_agg(e.pet || jsonb_build_object(
      'display_name',p.display_name,'profile_revision',p.profile_revision,
      'adopted_at',p.adopted_at,'level',1+(e.pet->>'xp')::bigint/30,
      'life_stage',case when (e.pet->>'xp')::bigint>=180 then 'companion'
        when (e.pet->>'xp')::bigint>=90 then 'mature'
        when (e.pet->>'xp')::bigint>=30 then 'growing' else 'young' end,
      'skills',jsonb_build_array('basic_care') ||
        case when (e.pet->>'xp')::bigint>=30 then '["travel"]'::jsonb else '[]'::jsonb end ||
        case when (e.pet->>'xp')::bigint>=90 then '["story_collection"]'::jsonb else '[]'::jsonb end,
      'keepsake',(c->'keepsakes') ? p.species) order by p.species),'[]'::jsonb)
    into pets
    from jsonb_array_elements(w->'pets') e(pet)
    join public.cf_game_pets p on p.user_id=auth.uid() and p.species=e.pet->>'species';
  select coalesce(jsonb_agg(jsonb_build_object('slot',d.slot,'kind',d.kind,'species',a.species) order by d.slot),'[]'::jsonb)
    into daily from public.cf_daily_credits d left join public.cf_pet_credit_assignments a
      on a.user_id=d.user_id and a.day=d.day and a.slot=d.slot
    where d.user_id=auth.uid() and d.day=(w->>'server_day')::date;
  -- Count unclaimed cumulative tiers, not the total wallet (which includes stage awards).
  select greatest(0,(c->>'care_days')::bigint/7-count(*)) into available
    from public.cf_care_milestones where user_id=auth.uid() and tier<=(c->>'care_days')::bigint/7;
  if (w->>'server_day')::date>=date '2026-12-02' then
    s:=date '2026-12-02'+(((w->>'server_day')::date-date '2026-12-02')/14)*14;
    select * into g from public.cf_stage_goals where user_id=auth.uid() and stage_start=s order by version desc limit 1;
    goal:=jsonb_build_object('stage_start',s,'stage_end',s+13,'version',coalesce(g.version,0),'mode',coalesce(g.mode,'observe'),'target',coalesce(g.target,7));
  end if;
  return jsonb_build_object('stage_goal',goal,'daily_credits',daily,'care_available',available,'schema_version',1,'server_day',w->'server_day',
    'coins',w->'coins','food',w->'food','care',c,'pets',pets);
end $$;
revoke all on function public.cf_game_snapshot() from public,anon,authenticated;
grant execute on function public.cf_game_snapshot() to authenticated;
-- Serialize with the existing goal and health-event writes; never silently overwrite a newer plan.
create function public.cf_save_current_stage_goal(p_stage date,p_version integer,p_mode text,p_target integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); d date:=(statement_timestamp() at time zone 'UTC')::date; s date; g public.cf_stage_goals%rowtype;
begin
  if d<date '2026-12-02' or p_version is null or p_version<0 or p_mode is null or p_mode not in ('observe','maintain','recover') or p_target is null or p_target not between 1 and 14 then
    raise exception 'invalid stage goal' using errcode='22023';
  end if;
  s:=date '2026-12-02'+((d-date '2026-12-02')/14)*14;
  if p_stage is distinct from s then raise exception 'stage changed' using errcode='40001'; end if;
  select * into g from public.cf_stage_goals where user_id=u and stage_start=s order by version desc limit 1;
  if coalesce(g.version,0)<>p_version then
    if g.version is not null and (g.mode,g.target) is not distinct from (p_mode,p_target) then return to_jsonb(g); end if;
    raise exception 'goal version changed' using errcode='40001';
  end if;
  return public.cf_stage_save_goal_at(p_mode,p_target,d);
end $$;
revoke all on function public.cf_save_current_stage_goal(date,integer,text,integer) from public,anon,authenticated;
grant execute on function public.cf_save_current_stage_goal(date,integer,text,integer) to authenticated;
commit;
