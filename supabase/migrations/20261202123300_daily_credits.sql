-- Additive, server-authoritative daily credits. No legacy balance import.
-- Until household timezone is explicitly configured, the server's UTC day is used.
begin;
create table public.cf_daily_credits (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('measurement','meal','movement','rest','sleep')),
  slot text generated always as (case when kind in ('movement','rest') then 'activity' else kind end) stored,
  coins integer generated always as (1) stored,
  food integer generated always as (case when kind in ('measurement','meal') then 1 else 0 end) stored,
  xp integer generated always as (case when kind='measurement' then 5 else 2 end) stored,
  created_at timestamptz not null default now(),
  primary key (user_id, day, slot)
);
alter table public.cf_daily_credits enable row level security;
revoke all on public.cf_daily_credits from public, anon, authenticated;
grant select on public.cf_daily_credits to authenticated;
create policy cf_daily_credits_own_read on public.cf_daily_credits for select to authenticated
  using (user_id = (select auth.uid()));

-- Only the authenticated member can record their own self-reported daily habit.
-- The database fixes the day, reward and identity; no client-supplied amounts or user IDs.
-- Measurement requires an existing cloud record. Movement/rest share a single slot.
-- One SQL transaction creates the event and its credit; retry returns the stored event.
create function public.cf_claim_daily_credit(p_kind text)
returns jsonb
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_day date := (statement_timestamp() at time zone 'UTC')::date;
  v_slot text;
  v_event public.cf_daily_credits%rowtype;
  v_inserted boolean;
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
  if p_kind='movement' and exists (
    select 1 from public.cf_records r where r.user_id=v_user and r.day=v_day
      and (r.period or r.unwell)
  ) then
    raise exception 'choose recovery instead' using errcode='22023';
  end if;
  insert into public.cf_daily_credits(user_id,day,kind)
    values(v_user,v_day,p_kind)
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
revoke all on function public.cf_claim_daily_credit(text) from public, anon, authenticated;
grant execute on function public.cf_claim_daily_credit(text) to authenticated;
commit;
