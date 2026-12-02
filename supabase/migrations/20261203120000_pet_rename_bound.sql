-- Bind profile edits to the account shown when the player submitted the form.
-- Additive migration; deploying it is a separate operation.
begin;
create function public.cf_rename_game_pet_bound(p_expected_actor uuid, p_species text, p_name text, p_revision integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or p_expected_actor is null or actor is distinct from p_expected_actor then
    raise exception 'authenticated actor mismatch' using errcode='42501';
  end if;
  return jsonb_build_object('actor_id',actor,'pet',public.cf_rename_game_pet(p_species,p_name,p_revision));
end $$;
revoke all on function public.cf_rename_game_pet_bound(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.cf_rename_game_pet_bound(uuid,text,text,integer) to authenticated;
commit;
