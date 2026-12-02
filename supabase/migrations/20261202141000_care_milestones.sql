-- Server-authoritative cumulative care milestones and deterministic keepsakes.
-- Additive only. No legacy import, production rollout, or outcome-based award.
begin;
create table public.cf_care_milestones (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  tier integer not null check(tier>0),
  created_at timestamptz not null default now(),
  primary key(user_id,tier)
);
create table public.cf_care_keepsakes (
  user_id uuid not null,
  species text not null,
  created_at timestamptz not null default now(),
  primary key(user_id,species),
  foreign key(user_id,species) references public.cf_game_pets(user_id,species) on delete cascade
);
alter table public.cf_care_milestones enable row level security;
alter table public.cf_care_keepsakes enable row level security;
revoke all on public.cf_care_milestones,public.cf_care_keepsakes from public,anon,authenticated;
grant select on public.cf_care_milestones,public.cf_care_keepsakes to authenticated;
create policy cf_care_milestones_own on public.cf_care_milestones for select to authenticated using(user_id=(select auth.uid()));
create policy cf_care_keepsakes_own on public.cf_care_keepsakes for select to authenticated using(user_id=(select auth.uid()));

-- Two distinct non-measurement slots OR a recovery event make a care day.
-- Rest and movement are the same slot. Rest alone qualifies to avoid pressuring ill users.
-- No weight, fat change, streak, partner progress, or client supplied quantity.
create function public.cf_care_days(p_user uuid) returns integer
language sql stable security invoker set search_path='' as $$
  select count(*)::integer from (
    select day from public.cf_daily_credits
      where user_id=p_user and day<=(statement_timestamp() at time zone 'UTC')::date
        and kind<>'measurement'
      group by day having count(*)>=2 or bool_or(kind='rest')
  ) d
$$;
revoke all on function public.cf_care_days(uuid) from public,anon,authenticated;

create function public.cf_claim_care_milestones() returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); days integer; n integer;
begin
  days:=public.cf_care_days(u);
  insert into public.cf_care_milestones(user_id,tier)
    select u,t from generate_series(1,days/7) t
    on conflict do nothing;
  get diagnostics n=row_count;
  return jsonb_build_object('care_days',days,'new_tokens',n,'earned_tiers',days/7);
end $$;

-- The semantic idempotency key is (member, species, keepsake), not a retry UUID.
-- Permanent entitlement is returned on replay even with zero balance.
create function public.cf_redeem_care_keepsake(p_species text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); balance bigint;
begin
  if not exists(select 1 from public.cf_game_pets where user_id=u and species=p_species) then
    raise exception 'owned pet required' using errcode='42501';
  end if;
  if exists(select 1 from public.cf_care_keepsakes where user_id=u and species=p_species) then
    return jsonb_build_object('inserted',false,'species',p_species,'keepsake',true);
  end if;
  select (select count(*) from public.cf_care_milestones where user_id=u)
       -(select count(*) from public.cf_care_keepsakes where user_id=u) into balance;
  if balance<1 then raise exception 'insufficient care tokens' using errcode='22023'; end if;
  insert into public.cf_care_keepsakes(user_id,species) values(u,p_species);
  return jsonb_build_object('inserted',true,'species',p_species,'keepsake',true);
end $$;

-- Read-only snapshot, membership checked. All rows are scoped to auth.uid().
create function public.cf_care_wallet() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); days integer; earned bigint; spent bigint;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  days:=public.cf_care_days(u);
  select count(*) into earned from public.cf_care_milestones where user_id=u;
  select count(*) into spent from public.cf_care_keepsakes where user_id=u;
  return jsonb_build_object('care_days',days,'tokens',earned-spent,'earned',earned,'spent',spent,
    'keepsakes',coalesce((select jsonb_agg(species order by species) from public.cf_care_keepsakes where user_id=u),'[]'::jsonb));
end $$;
revoke all on function public.cf_claim_care_milestones(),public.cf_redeem_care_keepsake(text),public.cf_care_wallet() from public,anon,authenticated;
grant execute on function public.cf_claim_care_milestones(),public.cf_redeem_care_keepsake(text),public.cf_care_wallet() to authenticated;
commit;
