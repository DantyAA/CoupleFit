-- Personal daily recovery choice; UTC day matches the authoritative credit ledger.
-- Does not create rewards, alter existing events, or collect health reasons.
begin;
create table public.cf_daily_recovery (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  day date not null,
  recovery boolean not null,
  revision integer not null check (revision>0),
  primary key(user_id,day)
);
alter table public.cf_daily_recovery enable row level security;
revoke all on public.cf_daily_recovery from public,anon,authenticated;
grant select on public.cf_daily_recovery to authenticated;
create policy cf_daily_recovery_own_read on public.cf_daily_recovery for select to authenticated
  using (user_id=(select auth.uid()));

create function public.cf_daily_recovery_status() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  u uuid:=public.cf_game_lock_member();
  d date:=(statement_timestamp() at time zone 'UTC')::date;
  c public.cf_daily_recovery%rowtype;
  g public.cf_stage_goals%rowtype;
  protected boolean;
begin
  select * into c from public.cf_daily_recovery where user_id=u and day=d;
  if d>=date '2026-12-02' then
    select * into g from public.cf_stage_goals
      where user_id=u and stage_start=date '2026-12-02'+((d-date '2026-12-02')/14)*14
      order by version desc limit 1;
  end if;
  protected:=coalesce(g.mode='recover',false) or exists(
    select 1 from public.cf_records where user_id=u and day=d and (period or unwell));
  return jsonb_build_object('server_day',d,'revision',coalesce(c.revision,0),
    'recovery',coalesce(c.recovery,false),'protected',protected,
    'movement_blocked',protected or coalesce(c.recovery,false));
end $$;

create function public.cf_set_daily_recovery(p_day date,p_revision integer,p_recovery boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  u uuid:=public.cf_game_lock_member();
  d date:=(statement_timestamp() at time zone 'UTC')::date;
  c public.cf_daily_recovery%rowtype;
begin
  if p_day is distinct from d then raise exception 'refresh server day' using errcode='22023'; end if;
  if p_revision is null or p_revision<0 or p_recovery is null then
    raise exception 'invalid recovery choice' using errcode='22023';
  end if;
  select * into c from public.cf_daily_recovery where user_id=u and day=d;
  -- A retry of the already selected state is a no-op, even with an old revision.
  if coalesce(c.recovery,false)=p_recovery then return public.cf_daily_recovery_status(); end if;
  if coalesce(c.revision,0)<>p_revision then raise exception 'recovery revision changed' using errcode='40001'; end if;
  insert into public.cf_daily_recovery(user_id,day,recovery,revision) values(u,d,p_recovery,1)
    on conflict(user_id,day) do update set recovery=excluded.recovery,revision=cf_daily_recovery.revision+1;
  return public.cf_daily_recovery_status();
end $$;
revoke all on function public.cf_daily_recovery_status(),public.cf_set_daily_recovery(date,integer,boolean) from public,anon,authenticated;
grant execute on function public.cf_daily_recovery_status(),public.cf_set_daily_recovery(date,integer,boolean) to authenticated;

-- Same member row lock serializes recovery changes and health claims.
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
      and r.weight>0 and r.weight<=600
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
