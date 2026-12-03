-- Private, free deterministic wish collection from existing health credits.
-- Earned opportunities do not expire. No new XP, wallet debit, or weight-based bonus.
begin;
create table public.cf_wish_claims (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  earned_day date not null check (isfinite(earned_day)),
  species text not null check (species in ('1f430','1f431','1f436','1f43b','1f43c','1f98a','1f427','1f439','1f9a6')),
  claimed_at timestamptz not null default now(),
  primary key(user_id,earned_day)
);
alter table public.cf_wish_claims enable row level security;
revoke all on public.cf_wish_claims from public,anon,authenticated;
grant select on public.cf_wish_claims to authenticated;
create policy cf_wish_own_read on public.cf_wish_claims for select to authenticated using (user_id=(select auth.uid()));

-- Only the authenticated member's earned days and selected cards are returned.
create function public.cf_wish_collection() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); d date:=(statement_timestamp() at time zone 'UTC')::date; available jsonb; cards jsonb;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  select coalesce(jsonb_agg(e.day order by e.day),'[]'::jsonb) into available
    from (select distinct c.day from public.cf_daily_credits c where c.user_id=u and c.day<=d
      and isfinite(c.day) and not exists(select 1 from public.cf_wish_claims w where w.user_id=u and w.earned_day=c.day)) e;
  select coalesce(jsonb_agg(jsonb_build_object('earned_day',w.earned_day,'species',w.species) order by w.earned_day),'[]'::jsonb)
    into cards from public.cf_wish_claims w where w.user_id=u;
  return jsonb_build_object('server_day',d,'available_days',available,'claims',cards,'rule','daily_health_choice_v1');
end $$;

-- Explicit earned day doubles as immutable idempotency key. Identical retries
-- return the original result; a different choice for the same day is rejected.
create function public.cf_claim_wish_choice(p_earned_day date,p_species text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); d date:=(statement_timestamp() at time zone 'UTC')::date; w public.cf_wish_claims%rowtype;
begin
  if p_earned_day is null or not isfinite(p_earned_day) or p_earned_day>d
     or p_species is null or p_species not in ('1f430','1f431','1f436','1f43b','1f43c','1f98a','1f427','1f439','1f9a6') then
    raise exception 'invalid wish choice' using errcode='22023';
  end if;
  select * into w from public.cf_wish_claims where user_id=u and earned_day=p_earned_day;
  if found then
    if w.species is distinct from p_species then raise exception 'wish already selected' using errcode='40001'; end if;
  else
    if not exists(select 1 from public.cf_daily_credits where user_id=u and day=p_earned_day) then
      raise exception 'earned health day required' using errcode='22023';
    end if;
    insert into public.cf_wish_claims(user_id,earned_day,species) values(u,p_earned_day,p_species);
  end if;
  return public.cf_wish_collection();
end $$;
revoke all on function public.cf_wish_collection(),public.cf_claim_wish_choice(date,text) from public,anon,authenticated;
grant execute on function public.cf_wish_collection(),public.cf_claim_wish_choice(date,text) to authenticated;
commit;
