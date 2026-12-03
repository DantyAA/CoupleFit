-- Additive read-only daily health ledger status; preserve existing snapshot contract and RLS.
begin;
create or replace function public.cf_game_snapshot() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare w jsonb; c jsonb; pets jsonb; daily jsonb; available bigint;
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
  return jsonb_build_object('daily_credits',daily,'care_available',available,'schema_version',1,'server_day',w->'server_day',
    'coins',w->'coins','food',w->'food','care',c,'pets',pets);
end $$;
revoke all on function public.cf_game_snapshot() from public,anon,authenticated;
grant execute on function public.cf_game_snapshot() to authenticated;
commit;
