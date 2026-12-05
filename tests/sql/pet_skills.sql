\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare r jsonb;
begin
  perform public.cf_adopt_game_pet('1f430');
  perform public.cf_adopt_game_pet('1f431');
  r:=public.cf_pet_skills('1f430');
  if r->'unlocked' is distinct from '[]'::jsonb or r->>'xp' is distinct from '0'
    or r->>'revision' is distinct from '0' or r->'signature_skill' is distinct from 'null'::jsonb then raise exception 'initial %',r; end if;
  begin perform public.cf_set_pet_skill('1f430','greeting',0); raise exception 'locked skill accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_set_pet_skill('1f430','invalid',0); raise exception 'invalid skill accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_set_pet_skill('1f430',null,-1); raise exception 'invalid revision accepted';
  exception when invalid_parameter_value then null; end;
  begin update public.cf_game_pets set signature_skill='story'; raise exception 'direct write';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Synthetic earned XP: 6 measurement credits = 30, 18 = 90, 36 = 180.
insert into public.cf_daily_credits(user_id,day,kind)
select '00000000-0000-4000-8000-000000000001'::uuid,(now() at time zone 'UTC')::date-i,'measurement'
from generate_series(1,36) i;
insert into public.cf_pet_credit_assignments(user_id,day,slot,species)
select user_id,day,slot,'1f430' from public.cf_daily_credits
where kind='measurement' and day>=(now() at time zone 'UTC')::date-6;
set local role authenticated;
do $$
declare r jsonb; wallet jsonb:=public.cf_game_snapshot();
begin
  r:=public.cf_pet_skills('1f430');
  if r->>'xp' is distinct from '30' or r->'unlocked' is distinct from '["greeting"]'::jsonb then raise exception 'first threshold %',r; end if;
  r:=public.cf_set_pet_skill('1f430','greeting',0);
  if r->>'signature_skill' is distinct from 'greeting' or r->>'revision' is distinct from '1' then raise exception 'selection %',r; end if;
  if public.cf_set_pet_skill('1f430','greeting',0) is distinct from r then raise exception 'retry changed'; end if;
  begin perform public.cf_set_pet_skill('1f430','story',1); raise exception 'premature story';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_set_pet_skill('1f430',null,0); raise exception 'stale clear';
  exception when serialization_failure then null; end;
  if public.cf_pet_skills('1f431')->'unlocked' is distinct from '[]'::jsonb then raise exception 'pet isolation'; end if;
  if public.cf_game_snapshot() is distinct from wallet then raise exception 'selection altered wallet or growth'; end if;
end $$;
reset role;
insert into public.cf_pet_credit_assignments(user_id,day,slot,species)
select user_id,day,slot,'1f430' from public.cf_daily_credits
where kind='measurement' and day between (now() at time zone 'UTC')::date-18 and (now() at time zone 'UTC')::date-7;
set local role authenticated;
do $$ begin
  if public.cf_pet_skills('1f430')->'unlocked' is distinct from '["greeting","starlight"]'::jsonb then raise exception 'second threshold'; end if;
  perform public.cf_set_pet_skill('1f430','starlight',1);
end $$;
reset role;
insert into public.cf_pet_credit_assignments(user_id,day,slot,species)
select user_id,day,slot,'1f430' from public.cf_daily_credits
where kind='measurement' and day<(now() at time zone 'UTC')::date-18;
set local role authenticated;
do $$
declare r jsonb; wallet jsonb:=public.cf_game_snapshot();
begin
  r:=public.cf_pet_skills('1f430');
  if r->>'xp' is distinct from '180' or r->'unlocked' is distinct from '["greeting","starlight","story"]'::jsonb then raise exception 'third threshold %',r; end if;
  r:=public.cf_set_pet_skill('1f430','story',2);
  if r->>'revision' is distinct from '3' then raise exception 'story selection'; end if;
  r:=public.cf_set_pet_skill('1f430',null,3);
  if r->'signature_skill' is distinct from 'null'::jsonb or r->>'revision' is distinct from '4' then raise exception 'clear'; end if;
  if public.cf_game_snapshot() is distinct from wallet then raise exception 'selection altered wallet or growth'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
  begin perform public.cf_pet_skills('1f430'); raise exception 'cross member read';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_set_pet_skill('1f430',null,4); raise exception 'cross member write';
  exception when insufficient_privilege then null; end;
  perform public.cf_adopt_game_pet('1f430');
  if public.cf_pet_skills('1f430')->>'xp' is distinct from '0' then raise exception 'same species leak'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_set_pet_skill('1f430',null,0); raise exception 'unbound write';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_pet_skills('1f430'); raise exception 'anonymous read';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
