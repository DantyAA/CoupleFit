-- Independent, private companion memory. No resource or health ledger writes.
begin;
alter table public.cf_game_pets
  add column favorite_action text check (favorite_action in ('play','pat','hug','bath')),
  add column favorite_revision integer not null default 0 check (favorite_revision>=0);
create table public.cf_pet_memories (
  user_id uuid not null,
  species text not null,
  action text not null check (action in ('feed','play','pat','hug','bath','care')),
  first_day date not null,
  last_day date not null check (last_day>=first_day),
  primary key (user_id,species,action),
  foreign key (user_id,species) references public.cf_game_pets(user_id,species) on delete cascade
);
alter table public.cf_pet_memories enable row level security;
revoke all on public.cf_pet_memories from public,anon,authenticated;
grant select on public.cf_pet_memories to authenticated;
create policy cf_memories_own on public.cf_pet_memories for select to authenticated using (user_id=(select auth.uid()));

create function public.cf_pet_companionship(p_species text) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare p public.cf_game_pets%rowtype; m jsonb;
begin
  select * into p from public.cf_game_pets where user_id=auth.uid() and species=p_species;
  if not found then raise exception 'owned pet required' using errcode='42501'; end if;
  select coalesce(jsonb_object_agg(action,jsonb_build_object('first',first_day,'last',last_day)),'{}'::jsonb)
    into m from public.cf_pet_memories where user_id=auth.uid() and species=p_species;
  return jsonb_build_object('species',p.species,'favorite',p.favorite_action,
    'favorite_revision',p.favorite_revision,'server_day',(statement_timestamp() at time zone 'UTC')::date,'memories',m);
end $$;

-- Day must match the server: delayed offline calls cannot create tomorrow's memory.
-- The member lock serializes both same-action and different-action writes.
create function public.cf_record_pet_memory(p_species text,p_action text,p_day date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member();
begin
  if p_action is null or p_action not in ('feed','play','pat','hug','bath','care')
    or p_day is distinct from (statement_timestamp() at time zone 'UTC')::date then
    raise exception 'invalid companion action or day' using errcode='22023';
  end if;
  if not exists(select 1 from public.cf_game_pets where user_id=u and species=p_species) then
    raise exception 'owned pet required' using errcode='42501';
  end if;
  insert into public.cf_pet_memories(user_id,species,action,first_day,last_day)
    values(u,p_species,p_action,p_day,p_day)
    on conflict(user_id,species,action) do update set last_day=excluded.last_day
    where cf_pet_memories.last_day<excluded.last_day;
  return public.cf_pet_companionship(p_species);
end $$;

-- Nullable favorite is an explicit clear. Different stale requests cannot overwrite it.
create function public.cf_set_pet_favorite(p_species text,p_favorite text,p_revision integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); p public.cf_game_pets%rowtype;
begin
  if (p_favorite is not null and p_favorite not in ('play','pat','hug','bath'))
    or p_revision is null or p_revision<0 then
    raise exception 'invalid companion favorite' using errcode='22023';
  end if;
  select * into p from public.cf_game_pets where user_id=u and species=p_species;
  if not found then raise exception 'owned pet required' using errcode='42501'; end if;
  if p.favorite_action is distinct from p_favorite then
    if p.favorite_revision<>p_revision then raise exception 'refresh companion favorite' using errcode='40001'; end if;
    update public.cf_game_pets set favorite_action=p_favorite,favorite_revision=favorite_revision+1
      where user_id=u and species=p_species;
  end if;
  return public.cf_pet_companionship(p_species);
end $$;

revoke all on function public.cf_pet_companionship(text),public.cf_record_pet_memory(text,text,date),
  public.cf_set_pet_favorite(text,text,integer) from public,anon,authenticated;
grant execute on function public.cf_pet_companionship(text),public.cf_record_pet_memory(text,text,date),
  public.cf_set_pet_favorite(text,text,integer) to authenticated;
commit;
