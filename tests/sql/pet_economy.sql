\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=(now() at time zone 'UTC')::date; r jsonb;
begin
  perform public.cf_adopt_game_pet('1f430');
  perform public.cf_adopt_game_pet('1f430');
  perform public.cf_adopt_game_pet('1f431');
  if (select count(*) from public.cf_game_pets)<>2 then raise exception 'adoption replay'; end if;
  begin perform public.cf_adopt_game_pet('unknown'); raise exception 'unknown species';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_claim_pet_credit('meal','1f436',d); raise exception 'unowned pet';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_claim_pet_credit('meal','1f430',d-1); raise exception 'stale claim';
  exception when invalid_parameter_value then null; end;
  r:=public.cf_claim_pet_credit('meal','1f430',d);
  if r#>>'{assignment,species}'<>'1f430' or r->>'inserted'<>'true' then raise exception 'claim assignment'; end if;
  r:=public.cf_claim_pet_credit('meal','1f431',d);
  if r#>>'{assignment,species}'<>'1f430' or r->>'inserted'<>'false' then raise exception 'assignment replay'; end if;
  perform public.cf_claim_pet_credit('rest','1f430',d);
  r:=public.cf_claim_pet_credit('movement','1f431',d);
  if r#>>'{assignment,species}'<>'1f430' then raise exception 'activity allocation'; end if;
  perform public.cf_claim_pet_credit('sleep','1f431',d);
  r:=public.cf_game_wallet();
  if r->>'coins'<>'3' or r->>'food'<>'1' or r#>>'{pets,0,xp}'<>'4' or r#>>'{pets,1,xp}'<>'2' then
    raise exception 'wallet/independent pet XP: %',r;
  end if;
  begin perform public.cf_spend_game_resource('10000000-0000-4000-8000-000000000001','1f430','scarf',d);
    raise exception 'premature scarf'; exception when invalid_parameter_value then null; end;
  r:=public.cf_spend_game_resource('10000000-0000-4000-8000-000000000002','1f430','treat',d);
  if r->>'inserted'<>'true' then raise exception 'treat'; end if;
  r:=public.cf_spend_game_resource('10000000-0000-4000-8000-000000000002','1f430','treat',d);
  if r->>'inserted'<>'false' or public.cf_game_wallet()->>'food'<>'0' then raise exception 'treat replay'; end if;
  begin perform public.cf_spend_game_resource('10000000-0000-4000-8000-000000000002','1f431','treat',d);
    raise exception 'changed replay payload'; exception when invalid_parameter_value then null; end;
  begin perform public.cf_spend_game_resource('10000000-0000-4000-8000-000000000003','1f430','treat',d);
    raise exception 'overdraw'; exception when invalid_parameter_value then null; end;
  begin insert into public.cf_game_pets(user_id,species) values(auth.uid(),'1f436');
    raise exception 'direct adoption'; exception when insufficient_privilege then null; end;
  begin update public.cf_pet_credit_assignments set species='1f431';
    raise exception 'direct reassignment'; exception when insufficient_privilege then null; end;
  begin delete from public.cf_game_spends;
    raise exception 'direct refund'; exception when insufficient_privilege then null; end;
end $$;
-- Seed synthetic past credits as the database administrator, not via client API.
reset role;
insert into public.cf_daily_credits(user_id,day,kind)
select '00000000-0000-4000-8000-000000000001'::uuid,(now() at time zone 'UTC')::date-i,'measurement'
from generate_series(1,2) i;
insert into public.cf_pet_credit_assignments(user_id,day,slot,species)
select user_id,day,slot,'1f430' from public.cf_daily_credits
where user_id='00000000-0000-4000-8000-000000000001' and kind='measurement';
set local role authenticated;
do $$
declare d date:=(now() at time zone 'UTC')::date; r jsonb;
begin
  if public.cf_game_wallet()#>>'{pets,0,xp}'<>'14' then raise exception 'fixture XP'; end if;
  perform public.cf_spend_game_resource('10000000-0000-4000-8000-000000000004','1f430','scarf',d);
  r:=public.cf_game_wallet();
  if r->>'coins'<>'2' or r#>>'{pets,0,scarf}'<>'true' then raise exception 'scarf unlock'; end if;
  begin perform public.cf_spend_game_resource('10000000-0000-4000-8000-000000000005','1f430','scarf',d);
    raise exception 'duplicate scarf'; exception when invalid_parameter_value then null; end;
  begin perform public.cf_spend_game_resource('10000000-0000-4000-8000-000000000006','1f430','trip',d);
    raise exception 'travel below Lv2'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
insert into public.cf_daily_credits(user_id,day,kind)
select '00000000-0000-4000-8000-000000000001'::uuid,(now() at time zone 'UTC')::date-i,'measurement'
from generate_series(3,6) i;
insert into public.cf_pet_credit_assignments(user_id,day,slot,species)
select user_id,day,slot,'1f430' from public.cf_daily_credits
where user_id='00000000-0000-4000-8000-000000000001' and kind='measurement'
on conflict do nothing;
set local role authenticated;
do $$
declare d date:=(now() at time zone 'UTC')::date; r jsonb;
begin
  perform public.cf_spend_game_resource('10000000-0000-4000-8000-000000000006','1f430','trip',d);
  r:=public.cf_game_wallet();
  if r->>'coins'<>'4' or r#>>'{pets,0,xp}'<>'34' or r#>>'{pets,0,trip_day}'<>d::text then raise exception 'trip'; end if;
  begin perform public.cf_spend_game_resource('10000000-0000-4000-8000-000000000007','1f430','trip',d);
    raise exception 'duplicate trip'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare d date:=(now() at time zone 'UTC')::date; r jsonb;
begin
  r:=public.cf_game_wallet();
  if r->>'coins'<>'0' or r->'pets'<>'[]'::jsonb then raise exception 'wallet privacy'; end if;
  if (select count(*) from public.cf_pet_credit_assignments)<>0 or (select count(*) from public.cf_game_spends)<>0 then
    raise exception 'cross account read';
  end if;
  begin perform public.cf_spend_game_resource('10000000-0000-4000-8000-000000000004','1f430','scarf',d);
    raise exception 'cross account spend'; exception when insufficient_privilege then null; end;
  perform public.cf_adopt_game_pet('1f430');
  perform public.cf_claim_pet_credit('rest','1f430',d);
  if public.cf_game_wallet()#>>'{pets,0,xp}'<>'2' then raise exception 'member2 independent'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_adopt_game_pet('1f430'); raise exception 'unbound adoption';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_game_wallet(); raise exception 'anonymous wallet';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
