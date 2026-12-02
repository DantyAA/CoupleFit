-- Additive pet profiles and one read-only versioned game snapshot.
-- No new rewards, no legacy import, no production rollout.
begin;
alter table public.cf_game_pets add column display_name text
  check (display_name is null or (char_length(display_name) between 1 and 24 and display_name !~ '[[:cntrl:]]'));
alter table public.cf_game_pets add column profile_revision integer not null default 0 check(profile_revision>=0);

-- An identical rename is safe to retry; conflicting device edits must refresh.
create function public.cf_rename_game_pet(p_species text,p_name text,p_revision integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); p public.cf_game_pets%rowtype; n text:=btrim(p_name);
begin
  if n is null or char_length(n) not between 1 and 24 or n ~ '[[:cntrl:]]'
    or p_revision is null or p_revision<0 then
    raise exception 'invalid pet profile' using errcode='22023';
  end if;
  select * into p from public.cf_game_pets where user_id=u and species=p_species;
  if not found then raise exception 'owned pet required' using errcode='42501'; end if;
  if p.display_name is distinct from n then
    if p.profile_revision<>p_revision then raise exception 'refresh pet profile' using errcode='40001'; end if;
    update public.cf_game_pets set display_name=n,profile_revision=profile_revision+1
      where user_id=u and species=p_species returning * into p;
  end if;
  return jsonb_build_object('species',p.species,'display_name',p.display_name,'profile_revision',p.profile_revision);
end $$;

-- Only earned health XP determines permanent progression; interactions never add XP.
-- These are gameplay thresholds, not medical targets or physical appearance assets.
create function public.cf_game_snapshot() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare w jsonb; c jsonb; pets jsonb;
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
  return jsonb_build_object('schema_version',1,'server_day',w->'server_day',
    'coins',w->'coins','food',w->'food','care',c,'pets',pets);
end $$;
revoke all on function public.cf_rename_game_pet(text,text,integer),public.cf_game_snapshot() from public,anon,authenticated;
grant execute on function public.cf_rename_game_pet(text,text,integer),public.cf_game_snapshot() to authenticated;
commit;
