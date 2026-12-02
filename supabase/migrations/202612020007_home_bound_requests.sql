-- Bind each request to the authenticated account and relationship originally
-- recorded by the client. Not deployed; legacy clients must be upgraded first.
begin;
create function public.cf_home_apply_bound(
 p_request_id uuid,p_expected_version bigint,p_action text,p_item_id uuid,p_x integer,p_y integer,
 p_expected_actor uuid,p_expected_couple uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_current_couple uuid;
begin
 if v_user is null or p_expected_actor is null or p_expected_couple is null
    or v_user is distinct from p_expected_actor then
   raise exception 'Request identity mismatch' using errcode='42501';
 end if;
 -- All relationship mutations must take this same couple lock first. Lock the
 -- member row too, so even a direct update/delete cannot race after validation.
 perform 1 from public.cf_couples where id=p_expected_couple for update;
 if not found then raise exception 'Request relationship mismatch' using errcode='42501'; end if;
 select couple_id into v_current_couple from public.cf_couple_members
   where user_id=v_user for update;
 if not found or v_current_couple is distinct from p_expected_couple then
   raise exception 'Request relationship mismatch' using errcode='42501';
 end if;
 return public.cf_home_apply(p_request_id,p_expected_version,p_action,p_item_id,p_x,p_y)
   || jsonb_build_object('actorId',v_user,'coupleId',p_expected_couple);
end; $$;
revoke all on function public.cf_home_apply_bound(uuid,bigint,text,uuid,integer,integer,uuid,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.cf_home_apply_bound(uuid,bigint,text,uuid,integer,integer,uuid,uuid) to authenticated;
-- Prevent direct use of the legacy unbound entry point. Definer ownership still
-- permits the wrapper to invoke it. This is a breaking API change for old clients.
revoke all on function public.cf_home_apply(uuid,bigint,text,uuid,integer,integer) from public,anon,authenticated,service_role;
commit;
