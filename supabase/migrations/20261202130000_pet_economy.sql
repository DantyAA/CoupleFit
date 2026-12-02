-- Additive per-member game economy. No legacy import or production rollout.
-- UTC day remains the same as cf_claim_daily_credit until household timezone is configured.
begin;
create table public.cf_game_pets (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  species text not null check (species in ('1f430','1f431','1f436','1f43b','1f43c','1f98a','1f427','1f439','1f9a6')),
  adopted_at timestamptz not null default now(),
  primary key(user_id,species)
);
create table public.cf_pet_credit_assignments (
  user_id uuid not null,
  day date not null,
  slot text not null,
  species text not null,
  primary key(user_id,day,slot),
  foreign key(user_id,day,slot) references public.cf_daily_credits(user_id,day,slot) on delete cascade,
  foreign key(user_id,species) references public.cf_game_pets(user_id,species) on delete cascade
);
create table public.cf_game_spends (
  user_id uuid not null,
  request_id uuid not null,
  species text not null,
  day date not null,
  item text not null check (item in ('scarf','trip','treat')),
  coins integer generated always as (case item when 'scarf' then 3 when 'trip' then 2 else 0 end) stored,
  food integer generated always as (case when item='treat' then 1 else 0 end) stored,
  created_at timestamptz not null default now(),
  primary key(user_id,request_id),
  foreign key(user_id,species) references public.cf_game_pets(user_id,species) on delete cascade
);
create unique index cf_game_one_scarf on public.cf_game_spends(user_id,species) where item='scarf';
create unique index cf_game_one_daily_trip on public.cf_game_spends(user_id,species,day) where item='trip';
alter table public.cf_game_pets enable row level security;
alter table public.cf_pet_credit_assignments enable row level security;
alter table public.cf_game_spends enable row level security;
revoke all on public.cf_game_pets,public.cf_pet_credit_assignments,public.cf_game_spends from public,anon,authenticated;
grant select on public.cf_game_pets,public.cf_pet_credit_assignments,public.cf_game_spends to authenticated;
create policy cf_pets_own on public.cf_game_pets for select to authenticated using (user_id=(select auth.uid()));
create policy cf_assignments_own on public.cf_pet_credit_assignments for select to authenticated using (user_id=(select auth.uid()));
create policy cf_spends_own on public.cf_game_spends for select to authenticated using (user_id=(select auth.uid()));

-- Serialize mutations for a member using the existing membership row.
-- All externally callable mutators derive identity from auth.uid().
create function public.cf_game_lock_member() returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
  if u is null then raise exception 'member required' using errcode='42501'; end if;
  perform 1 from public.cf_members where user_id=u for update;
  if not found then raise exception 'member required' using errcode='42501'; end if;
  return u;
end $$;
revoke all on function public.cf_game_lock_member() from public,anon,authenticated;

create function public.cf_adopt_game_pet(p_species text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); p public.cf_game_pets%rowtype;
begin
  if p_species is null or p_species not in ('1f430','1f431','1f436','1f43b','1f43c','1f98a','1f427','1f439','1f9a6') then
    raise exception 'unsupported species' using errcode='22023';
  end if;
  insert into public.cf_game_pets(user_id,species) values(u,p_species) on conflict do nothing;
  select * into strict p from public.cf_game_pets where user_id=u and species=p_species;
  return to_jsonb(p);
end $$;

-- A credit may be assigned once; retries with another owned pet return the original
-- assignment. Explicit expected UTC day prevents a delayed retry from earning tomorrow's credit.
create function public.cf_claim_pet_credit(p_kind text,p_species text,p_day date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); r jsonb; s text; a public.cf_pet_credit_assignments%rowtype;
begin
  if p_day is distinct from (statement_timestamp() at time zone 'UTC')::date then
    raise exception 'refresh server day' using errcode='22023';
  end if;
  if not exists(select 1 from public.cf_game_pets where user_id=u and species=p_species) then
    raise exception 'owned pet required' using errcode='42501';
  end if;
  r:=public.cf_claim_daily_credit(p_kind);
  s:=r#>>'{event,slot}';
  insert into public.cf_pet_credit_assignments(user_id,day,slot,species) values(u,p_day,s,p_species)
    on conflict do nothing;
  select * into strict a from public.cf_pet_credit_assignments where user_id=u and day=p_day and slot=s;
  return r || jsonb_build_object('assignment',to_jsonb(a));
end $$;

-- Wallet and pet XP are derived from immutable credits/assignments/spends.
-- No balance or XP can be supplied by the client.
create function public.cf_game_wallet() returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'coins',coalesce((select sum(coins) from public.cf_daily_credits where user_id=auth.uid()),0)
      -coalesce((select sum(coins) from public.cf_game_spends where user_id=auth.uid()),0),
    'food',coalesce((select sum(food) from public.cf_daily_credits where user_id=auth.uid()),0)
      -coalesce((select sum(food) from public.cf_game_spends where user_id=auth.uid()),0),
    'pets',coalesce((select jsonb_agg(jsonb_build_object('species',p.species,'xp',
      coalesce((select sum(c.xp) from public.cf_pet_credit_assignments a
        join public.cf_daily_credits c using(user_id,day,slot)
        where a.user_id=p.user_id and a.species=p.species),0),
      'scarf',exists(select 1 from public.cf_game_spends s where s.user_id=p.user_id and s.species=p.species and s.item='scarf'),
      'trip_day',(select max(day) from public.cf_game_spends s where s.user_id=p.user_id and s.species=p.species and s.item='trip'))
      order by p.species) from public.cf_game_pets p where p.user_id=auth.uid()),'[]'::jsonb),
    'server_day',(statement_timestamp() at time zone 'UTC')::date)
$$;

-- Costs and thresholds match current local scarf, travel and optional treat.
-- A caller-generated request ID is an immutable idempotency key per member.
-- Replay is checked before the day/balance gates, including after midnight.
create function public.cf_spend_game_resource(p_request uuid,p_species text,p_item text,p_day date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); r public.cf_game_spends%rowtype;
  coins_available bigint; food_available bigint; pet_xp bigint; coin_cost integer; food_cost integer;
begin
  if p_request is null or p_species is null or p_day is null or p_item is null
     or p_item not in ('scarf','trip','treat') then
    raise exception 'invalid spend request' using errcode='22023';
  end if;
  select * into r from public.cf_game_spends where user_id=u and request_id=p_request;
  if found then
    if (r.species,r.item,r.day) is distinct from (p_species,p_item,p_day) then
      raise exception 'request id conflict' using errcode='22023';
    end if;
    return jsonb_build_object('inserted',false,'spend',to_jsonb(r));
  end if;
  if p_day is distinct from (statement_timestamp() at time zone 'UTC')::date then
    raise exception 'refresh server day' using errcode='22023';
  end if;
  if not exists(select 1 from public.cf_game_pets where user_id=u and species=p_species) then
    raise exception 'owned pet required' using errcode='42501';
  end if;
  if p_item='scarf' and exists(select 1 from public.cf_game_spends where user_id=u and species=p_species and item='scarf') then
    raise exception 'scarf already unlocked' using errcode='22023';
  end if;
  if p_item='trip' and exists(select 1 from public.cf_game_spends where user_id=u and species=p_species and item='trip' and day=p_day) then
    raise exception 'trip already recorded today' using errcode='22023';
  end if;
  select coalesce(sum(c.xp),0) into pet_xp from public.cf_pet_credit_assignments a
    join public.cf_daily_credits c using(user_id,day,slot) where a.user_id=u and a.species=p_species;
  if (p_item='scarf' and pet_xp<10) or (p_item='trip' and pet_xp<30) then
    raise exception 'pet growth required' using errcode='22023';
  end if;
  coin_cost:=case p_item when 'scarf' then 3 when 'trip' then 2 else 0 end;
  food_cost:=case when p_item='treat' then 1 else 0 end;
  select coalesce(sum(coins),0),coalesce(sum(food),0) into coins_available,food_available
    from public.cf_daily_credits where user_id=u;
  select coins_available-coalesce(sum(coins),0),food_available-coalesce(sum(food),0)
    into coins_available,food_available from public.cf_game_spends where user_id=u;
  if coins_available<coin_cost or food_available<food_cost then
    raise exception 'insufficient resource' using errcode='22023';
  end if;
  insert into public.cf_game_spends(user_id,request_id,species,day,item)
    values(u,p_request,p_species,p_day,p_item) returning * into r;
  return jsonb_build_object('inserted',true,'spend',to_jsonb(r));
end $$;
revoke all on function public.cf_adopt_game_pet(text),public.cf_claim_pet_credit(text,text,date),
  public.cf_game_wallet(),public.cf_spend_game_resource(uuid,text,text,date) from public,anon,authenticated;
grant execute on function public.cf_adopt_game_pet(text),public.cf_claim_pet_credit(text,text,date),
  public.cf_game_wallet(),public.cf_spend_game_resource(uuid,text,text,date) to authenticated;
commit;
