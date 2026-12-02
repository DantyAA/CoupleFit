-- Bind reward requests to the account the player saw when submitting.
-- Additive only; application and production deployment are separate steps.
begin;
create function public.cf_claim_pet_credit_bound(p_expected_actor uuid,p_kind text,p_species text,p_day date) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare actor uuid := auth.uid();
begin
 if actor is null or p_expected_actor is null or actor is distinct from p_expected_actor then
  raise exception 'authenticated actor mismatch' using errcode='42501';
 end if;
 return jsonb_build_object('actor_id',actor,'result',public.cf_claim_pet_credit(p_kind,p_species,p_day));
end $$;
create function public.cf_claim_care_milestones_bound(p_expected_actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare actor uuid := auth.uid();
begin
 if actor is null or p_expected_actor is null or actor is distinct from p_expected_actor then
  raise exception 'authenticated actor mismatch' using errcode='42501';
 end if;
 return jsonb_build_object('actor_id',actor,'result',public.cf_claim_care_milestones());
end $$;
create function public.cf_redeem_care_keepsake_bound(p_expected_actor uuid,p_species text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare actor uuid := auth.uid();
begin
 if actor is null or p_expected_actor is null or actor is distinct from p_expected_actor then
  raise exception 'authenticated actor mismatch' using errcode='42501';
 end if;
 return jsonb_build_object('actor_id',actor,'result',public.cf_redeem_care_keepsake(p_species));
end $$;
revoke all on function public.cf_claim_pet_credit_bound(uuid,text,text,date),public.cf_claim_care_milestones_bound(uuid),public.cf_redeem_care_keepsake_bound(uuid,text) from public,anon,authenticated;
grant execute on function public.cf_claim_pet_credit_bound(uuid,text,text,date),public.cf_claim_care_milestones_bound(uuid),public.cf_redeem_care_keepsake_bound(uuid,text) to authenticated;
commit;
