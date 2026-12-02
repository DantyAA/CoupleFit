-- Additive read-only identity binding for pet snapshots. No production rollout.
begin;
create function public.cf_game_snapshot_bound(p_expected_actor uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare actor uuid:=auth.uid();
begin
  if actor is null or p_expected_actor is null or actor is distinct from p_expected_actor then
    raise exception 'authenticated actor mismatch' using errcode='42501';
  end if;
  -- The existing snapshot verifies membership and applies its own RLS scope.
  return jsonb_build_object('actor_id',actor,'snapshot',public.cf_game_snapshot());
end $$;
revoke all on function public.cf_game_snapshot_bound(uuid) from public,anon,authenticated;
grant execute on function public.cf_game_snapshot_bound(uuid) to authenticated;
commit;
