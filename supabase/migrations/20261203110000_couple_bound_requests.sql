-- Additive account-bound relationship entry points. Not deployed automatically.
begin;
create function public.cf_couple_status_bound(p_expected_actor uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); couple uuid; member_slot smallint; paired boolean;
begin
 if actor is null or p_expected_actor is null or actor is distinct from p_expected_actor then
  raise exception 'authenticated actor mismatch' using errcode='42501';
 end if;
 select couple_id into couple from public.cf_couple_members where user_id=actor;
 if not found then return jsonb_build_object('actorId',actor,'coupleId',null,'slot',null,'paired',false); end if;
 perform 1 from public.cf_couples where id=couple for update;
 select slot into member_slot from public.cf_couple_members where user_id=actor and couple_id=couple for update;
 if not found then raise exception 'relationship mismatch' using errcode='42501'; end if;
 select count(*)=2 into paired from public.cf_couple_members where couple_id=couple;
 return jsonb_build_object('actorId',actor,'coupleId',couple,'slot',member_slot,'paired',paired);
end $$;
create function public.cf_create_couple_bound(p_expected_actor uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); couple uuid;
begin
 if actor is null or p_expected_actor is null or actor is distinct from p_expected_actor then
  raise exception 'authenticated actor mismatch' using errcode='42501';
 end if;
 couple:=public.cf_create_couple();
 return jsonb_build_object('actorId',actor,'coupleId',couple);
end $$;
create function public.cf_create_couple_invite_bound(p_expected_actor uuid,p_expected_couple uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); current_couple uuid; invite text;
begin
 if actor is null or p_expected_actor is null or actor is distinct from p_expected_actor or p_expected_couple is null then
  raise exception 'authenticated actor mismatch' using errcode='42501';
 end if;
 perform 1 from public.cf_couples where id=p_expected_couple for update;
 if not found then raise exception 'relationship mismatch' using errcode='42501'; end if;
 select couple_id into current_couple from public.cf_couple_members where user_id=actor for update;
 if not found or current_couple is distinct from p_expected_couple then raise exception 'relationship mismatch' using errcode='42501'; end if;
 invite:=public.cf_create_couple_invite();
 return jsonb_build_object('actorId',actor,'coupleId',current_couple,'invite',invite);
end $$;
create function public.cf_join_couple_bound(p_expected_actor uuid,p_token text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); couple uuid;
begin
 if actor is null or p_expected_actor is null or actor is distinct from p_expected_actor then
  raise exception 'authenticated actor mismatch' using errcode='42501';
 end if;
 couple:=public.cf_join_couple(p_token);
 return jsonb_build_object('actorId',actor,'coupleId',couple);
end $$;
revoke all on function public.cf_couple_status_bound(uuid), public.cf_create_couple_bound(uuid), public.cf_create_couple_invite_bound(uuid,uuid), public.cf_join_couple_bound(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cf_couple_status_bound(uuid), public.cf_create_couple_bound(uuid), public.cf_create_couple_invite_bound(uuid,uuid), public.cf_join_couple_bound(uuid,text) to authenticated;
commit;
