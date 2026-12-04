\set ON_ERROR_STOP on
begin;
-- Disposable fixture only; simulate direct authenticated API writes under owner-only RLS.
alter table public.cf_records enable row level security;
grant select,insert,update on public.cf_records to authenticated;
create policy fixture_record_owner on public.cf_records for all to authenticated
  using (user_id=auth.uid()) with check (user_id=auth.uid());
-- Simulate a legacy invalid observation predating the new trigger; never do this in production.
alter table public.cf_records disable trigger cf_validate_record_write;
insert into public.cf_records(user_id,day,weight,fat,muscle)
values ('00000000-0000-4000-8000-000000000001',(statement_timestamp() at time zone 'UTC')::date-10,150,90,0);
alter table public.cf_records enable trigger cf_validate_record_write;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare u uuid:=auth.uid(); d date:=(statement_timestamp() at time zone 'UTC')::date;
  wallet jsonb; game_wallet jsonb; first_claim jsonb; repeat_claim jsonb;
  credit_count bigint;
begin
  wallet:=public.cf_care_wallet();
  game_wallet:=public.cf_game_wallet();
  select count(*) into credit_count from public.cf_daily_credits where user_id=u;
  begin
    insert into public.cf_records(user_id,day,weight) values(u,d,0);
    raise exception 'zero weight accepted';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.cf_records(user_id,day,weight) values(u,d,'NaN'::numeric);
    raise exception 'NaN accepted';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.cf_records(user_id,day,weight,fat) values(u,d,150,76);
    raise exception 'fat above input bound accepted';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.cf_records(user_id,day,weight,muscle) values(u,d,150,'Infinity'::numeric);
    raise exception 'infinite muscle accepted';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.cf_records(user_id,day,weight,water) values(u,d,150,0);
    raise exception 'zero water accepted';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.cf_records(user_id,day,weight,sleep) values(u,d,150,24.1);
    raise exception 'sleep above input bound accepted';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.cf_records(user_id,day,weight) values(u,d+2,150);
    raise exception 'far future accepted';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.cf_records(user_id,day,weight) values(u,'infinity'::date,150);
    raise exception 'infinite day accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.cf_claim_daily_credit('measurement');
    raise exception 'invalid write enabled reward';
  exception when invalid_parameter_value then null; end;
  if public.cf_care_wallet() is distinct from wallet or public.cf_game_wallet() is distinct from game_wallet
    or (select count(*) from public.cf_daily_credits where user_id=u)<>credit_count
    then raise exception 'invalid writes minted resources'; end if;
  insert into public.cf_records(user_id,day,weight,sleep,period,unwell) values(u,d,150,0,true,true);
  insert into public.cf_records(user_id,day,weight,fat,muscle,water,sleep) values(u,d+1,151,25,30,55,8);
  begin
    update public.cf_records set weight=601 where user_id=u and day=d;
    raise exception 'invalid update accepted';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.cf_records(user_id,day,weight,fat) values(u,d,150,-1)
      on conflict(user_id,day) do update set fat=excluded.fat;
    raise exception 'invalid upsert accepted';
  exception when invalid_parameter_value then null; end;
  update public.cf_records set weight=152,sleep=null where user_id=u and day=d;
  if not exists(select 1 from public.cf_records where user_id=u and day=d and weight=152
    and sleep is null and period and unwell) then raise exception 'valid edit or special status lost'; end if;
  -- Legacy data remains intact, and corrections need not fix unrelated fields.
  update public.cf_records set fat=25 where user_id=u and day=d-10;
  if not exists(select 1 from public.cf_records where user_id=u and day=d-10 and fat=25 and muscle=0)
    then raise exception 'legacy correction failed'; end if;
  update public.cf_records set muscle=30 where user_id=u and day=d-10;
  begin
    insert into public.cf_records(user_id,day,weight) values('00000000-0000-4000-8000-000000000002',d-1,150);
    raise exception 'cross-account write accepted';
  exception when insufficient_privilege then null; end;
  if public.cf_care_wallet() is distinct from wallet or public.cf_game_wallet() is distinct from game_wallet
    or (select count(*) from public.cf_daily_credits where user_id=u)<>credit_count
    then raise exception 'saving alone minted resources'; end if;
  first_claim:=public.cf_claim_daily_credit('measurement');
  repeat_claim:=public.cf_claim_daily_credit('measurement');
  if first_claim->>'inserted' is distinct from 'true' or repeat_claim->>'inserted' is distinct from 'false'
    or first_claim->'event' is distinct from repeat_claim->'event' then raise exception 'measurement idempotency'; end if;
  if (first_claim->'event'->>'coins')::int is distinct from 1
    or (first_claim->'event'->>'food')::int is distinct from 1
    or (first_claim->'event'->>'xp')::int is distinct from 5
    or (select count(*) from public.cf_daily_credits where user_id=u)<>credit_count+1
    or (public.cf_game_wallet()->>'coins')::int is distinct from (game_wallet->>'coins')::int+1
    or (public.cf_game_wallet()->>'food')::int is distinct from (game_wallet->>'food')::int+1
    then raise exception 'measurement credit quantity changed or duplicated'; end if;
end $$;
rollback;
