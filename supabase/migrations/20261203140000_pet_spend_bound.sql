-- Additive account-bound spend wrapper. The legacy RPC remains available.
begin;
create function public.cf_spend_game_resource_bound(p_expected_actor uuid,p_request uuid,p_species text,p_item text,p_day date) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare actor uuid := auth.uid();
begin
 if actor is null or p_expected_actor is null or actor is distinct from p_expected_actor then
  raise exception 'authenticated actor mismatch' using errcode='42501';
 end if;
 return jsonb_build_object('actor_id',actor,'result',public.cf_spend_game_resource(p_request,p_species,p_item,p_day));
end $$;
revoke all on function public.cf_spend_game_resource_bound(uuid,uuid,text,text,date) from public,anon,authenticated;
grant execute on function public.cf_spend_game_resource_bound(uuid,uuid,text,text,date) to authenticated;
commit;
