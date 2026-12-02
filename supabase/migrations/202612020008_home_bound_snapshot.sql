-- Unreleased: bound snapshot and breaking removal of legacy snapshot access.
-- Requires deployment coordination with upgraded clients. Real multi-connection
-- concurrency and relationship mutation paths must be verified before release.
begin;
create function public.cf_home_snapshot_bound(p_expected_actor uuid, p_expected_couple uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_couple uuid;
  v_current_couple uuid;
  v_result jsonb;
begin
  if v_user is null or p_expected_actor is null or v_user is distinct from p_expected_actor then
    raise exception 'Request identity mismatch' using errcode = '42501';
  end if;
  -- The first lookup only identifies which relationship to lock. Never return
  -- data from it until membership is locked and checked again.
  select couple_id into v_couple from public.cf_couple_members where user_id = v_user;
  if not found then raise exception 'Couple membership required' using errcode = '42501'; end if;
  -- Lock order matches cf_home_apply_bound: couple, then member. Relationship
  -- mutation paths must take the same couple lock before changing membership.
  perform 1 from public.cf_couples where id = v_couple for update;
  if not found then raise exception 'Request relationship mismatch' using errcode = '42501'; end if;
  select couple_id into v_current_couple from public.cf_couple_members where user_id = v_user for update;
  if not found or v_current_couple is distinct from v_couple then
    raise exception 'Request relationship mismatch' using errcode = '42501';
  end if;
  if p_expected_couple is not null and p_expected_couple is distinct from v_couple then
    raise exception 'Request relationship mismatch' using errcode = '42501';
  end if;
  select jsonb_build_object('actorId', v_user, 'coupleId', v_couple,
    'version', coalesce((select version from public.cf_home_versions where couple_id = v_couple), 0),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'x', x, 'y', y) order by id)
      from public.cf_home_furniture where couple_id = v_couple), '[]'::jsonb)) into v_result;
  return v_result;
end; $$;
revoke all on function public.cf_home_snapshot_bound(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.cf_home_snapshot_bound(uuid,uuid) to authenticated;
revoke all on function public.cf_home_snapshot() from public, anon, authenticated, service_role;
commit;
