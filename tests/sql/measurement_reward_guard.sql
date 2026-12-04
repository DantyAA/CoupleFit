\set ON_ERROR_STOP on
begin;
-- Disposable synthetic legacy data, inserted as fixture owner before the guard existed.
alter table public.cf_records disable trigger cf_validate_record_write;
insert into public.cf_records(user_id,day,weight,fat,muscle,water,sleep)
values ('00000000-0000-4000-8000-000000000001',(statement_timestamp() at time zone 'UTC')::date,150,90,0,0,25);
alter table public.cf_records enable trigger cf_validate_record_write;
alter table public.cf_records enable row level security;
grant select,update on public.cf_records to authenticated;
create policy fixture_record_owner on public.cf_records for all to authenticated
  using (user_id=auth.uid()) with check (user_id=auth.uid());
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare u uuid:=auth.uid(); d date:=(statement_timestamp() at time zone 'UTC')::date;
  wallet jsonb; first_claim jsonb; replay jsonb; rest_claim jsonb; credit_count bigint;
begin
  perform public.cf_adopt_game_pet('1f430');
  wallet:=public.cf_game_wallet();
  select count(*) into credit_count from public.cf_daily_credits where user_id=u;
  begin
    perform public.cf_claim_daily_credit('measurement');
    raise exception 'invalid legacy measurement credited';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.cf_claim_pet_credit('measurement','1f430',d);
    raise exception 'invalid legacy measurement allocated XP';
  exception when invalid_parameter_value then null; end;
  update public.cf_records set fat=25,muscle=30,water=55 where user_id=u and day=d;
  begin
    perform public.cf_claim_daily_credit('measurement');
    raise exception 'invalid remaining sleep credited';
  exception when invalid_parameter_value then null; end;
  if public.cf_game_wallet() is distinct from wallet
    or (select count(*) from public.cf_daily_credits where user_id=u)<>credit_count
    or exists(select 1 from public.cf_pet_credit_assignments where user_id=u)
    then raise exception 'invalid legacy record changed wallet or XP'; end if;
  -- A person can rest without a valid measurement; no forced correction or weighing.
  rest_claim:=public.cf_claim_pet_credit('rest','1f430',d);
  if rest_claim->>'inserted' is distinct from 'true' then raise exception 'rest unavailable'; end if;
  update public.cf_records set sleep=null where user_id=u and day=d;
  first_claim:=public.cf_claim_pet_credit('measurement','1f430',d);
  replay:=public.cf_claim_pet_credit('measurement','1f430',d);
  if first_claim->>'inserted' is distinct from 'true'
    or replay->>'inserted' is distinct from 'false'
    or first_claim->'event' is distinct from replay->'event'
    or first_claim->'assignment' is distinct from replay->'assignment'
    or (first_claim->'event'->>'xp')::int is distinct from 5
    or (select count(*) from public.cf_daily_credits where user_id=u)<>credit_count+2
    or (select count(*) from public.cf_pet_credit_assignments where user_id=u)<>2
    then raise exception 'corrected measurement idempotency failed'; end if;
end $$;
-- Simulate a legacy corruption after an already-earned credit: no clawback.
reset role;
alter table public.cf_records disable trigger cf_validate_record_write;
update public.cf_records set fat=90 where user_id='00000000-0000-4000-8000-000000000001' and day=(statement_timestamp() at time zone 'UTC')::date;
alter table public.cf_records enable trigger cf_validate_record_write;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare wallet jsonb:=public.cf_game_wallet(); replay jsonb;
begin
  replay:=public.cf_claim_pet_credit('measurement','1f430',(statement_timestamp() at time zone 'UTC')::date);
  if replay->>'inserted' is distinct from 'false' or public.cf_game_wallet() is distinct from wallet
    then raise exception 'existing credit changed after record correction'; end if;
end $$;
rollback;
