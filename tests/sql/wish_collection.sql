\set ON_ERROR_STOP on
begin;
-- Disposable synthetic past health day, including multiple slots; no expiry.
insert into public.cf_daily_credits(user_id,day,kind) values
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date-30,'rest'),
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date-30,'meal'),
 ('00000000-0000-4000-8000-000000000002',(now() at time zone 'UTC')::date-31,'rest');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=(now() at time zone 'UTC')::date; r jsonb; before_wallet jsonb;
begin
  r:=public.cf_wish_collection();
  if r->'available_days' is distinct from jsonb_build_array(d-30) or r->'claims' is distinct from '[]'::jsonb then raise exception 'initial wish collection %',r; end if;
  begin perform public.cf_claim_wish_choice(d-31,'1f430'); raise exception 'other member day accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_claim_wish_choice(d+1,'1f430'); raise exception 'future day accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_claim_wish_choice('infinity'::date,'1f430'); raise exception 'infinite day accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_claim_wish_choice(d-30,'invalid'); raise exception 'invalid species accepted';
  exception when invalid_parameter_value then null; end;
  before_wallet:=public.cf_game_snapshot();
  r:=public.cf_claim_wish_choice(d-30,'1f430');
  if r->'available_days' is distinct from '[]'::jsonb or r->'claims' is distinct from jsonb_build_array(jsonb_build_object('earned_day',d-30,'species','1f430')) then raise exception 'claim %',r; end if;
  if public.cf_claim_wish_choice(d-30,'1f430') is distinct from r then raise exception 'retry changed collection'; end if;
  begin perform public.cf_claim_wish_choice(d-30,'1f431'); raise exception 'duplicate different choice accepted';
  exception when serialization_failure then null; end;
  if public.cf_game_snapshot() is distinct from before_wallet then raise exception 'wish changed wallet or pet XP'; end if;
  begin delete from public.cf_wish_claims; raise exception 'direct delete accepted';
  exception when insufficient_privilege then null; end;
  begin insert into public.cf_wish_claims(user_id,earned_day,species) values(auth.uid(),d,'1f430'); raise exception 'direct insert accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare d date:=(now() at time zone 'UTC')::date; r jsonb;
begin
  r:=public.cf_wish_collection();
  if r->'available_days' is distinct from jsonb_build_array(d-31) or r->'claims' is distinct from '[]'::jsonb or (select count(*) from public.cf_wish_claims)<>0 then raise exception 'member isolation %',r; end if;
  perform public.cf_claim_wish_choice(d-31,'1f431');
  if (select count(*) from public.cf_wish_claims)<>1 then raise exception 'independent claim missing'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_wish_collection(); raise exception 'unbound read accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_claim_wish_choice((now() at time zone 'UTC')::date,'1f430'); raise exception 'unbound claim accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_wish_collection(); raise exception 'anon read accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_claim_wish_choice((now() at time zone 'UTC')::date,'1f430'); raise exception 'anon claim accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
