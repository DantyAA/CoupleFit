-- Validate persisted legacy measurements at first reward claim as well as at write time.
-- Existing credits remain immutable. Optional fields may be absent; no outcome-based reward.
begin;
create or replace function public.cf_claim_daily_credit(p_kind text)
returns jsonb
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_user uuid := public.cf_game_lock_member();
  v_day date := (statement_timestamp() at time zone 'UTC')::date;
  v_slot text;
  v_event public.cf_daily_credits%rowtype;
  v_inserted boolean;
  v_stage date;
  v_goal public.cf_stage_goals%rowtype;
begin
  if v_user is null or not exists (select 1 from public.cf_members m where m.user_id=v_user) then
    raise exception 'member required' using errcode='42501';
  end if;
  if p_kind is null or p_kind not in ('measurement','meal','movement','rest','sleep') then
    raise exception 'unsupported event' using errcode='22023';
  end if;
  v_slot := case when p_kind in ('movement','rest') then 'activity' else p_kind end;
  -- Return the same immutable result even if a measurement was subsequently edited.
  select * into v_event from public.cf_daily_credits
    where user_id=v_user and day=v_day and slot=v_slot;
  if found then
    return jsonb_build_object('inserted',false,'event',to_jsonb(v_event));
  end if;
  if p_kind='measurement' and not exists (
    select 1 from public.cf_records r where r.user_id=v_user and r.day=v_day
      and r.weight between 1 and 600
      and (r.fat is null or r.fat between 1 and 75)
      and (r.muscle is null or r.muscle between 1 and 300)
      and (r.water is null or r.water between 1 and 100)
      and (r.sleep is null or r.sleep between 0 and 24)
  ) then
    raise exception 'confirmed cloud measurement required' using errcode='22023';
  end if;
  if v_day>=date '2026-12-02' then
    v_stage:=date '2026-12-02'+((v_day-date '2026-12-02')/14)*14;
    select * into v_goal from public.cf_stage_goals where user_id=v_user and stage_start=v_stage order by version desc limit 1;
  end if;
  if p_kind='movement' and (v_goal.mode='recover' or exists (
    select 1 from public.cf_daily_recovery c where c.user_id=v_user and c.day=v_day and c.recovery
  ) or exists (
    select 1 from public.cf_records r where r.user_id=v_user and r.day=v_day
      and (r.period or r.unwell)
  )) then
    raise exception 'choose recovery instead' using errcode='22023';
  end if;
  insert into public.cf_daily_credits(user_id,day,kind,stage_start,goal_version)
    values(v_user,v_day,p_kind,v_goal.stage_start,v_goal.version)
    on conflict (user_id,day,slot) do nothing
    returning * into v_event;
  v_inserted := found;
  if not v_inserted then
    select * into strict v_event from public.cf_daily_credits
      where user_id=v_user and day=v_day and slot=v_slot;
  end if;
  return jsonb_build_object('inserted',v_inserted,'event',to_jsonb(v_event));
end;
$$;
commit;
