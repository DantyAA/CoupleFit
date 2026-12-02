\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare r jsonb;
begin
  r:=public.cf_claim_daily_credit('meal');
  if r->>'inserted' <> 'true' or r#>>'{event,food}' <> '1' then raise exception 'meal'; end if;
  if public.cf_claim_daily_credit('meal')->>'inserted' <> 'false' then raise exception 'duplicate'; end if;
  r:=public.cf_claim_daily_credit('rest');
  if r#>>'{event,xp}' <> '2' then raise exception 'rest reward'; end if;
  r:=public.cf_claim_daily_credit('movement');
  if r->>'inserted' <> 'false' or r#>>'{event,kind}' <> 'rest' then raise exception 'shared slot'; end if;
  perform public.cf_claim_daily_credit('sleep');
  begin
    perform public.cf_claim_daily_credit('measurement');
    raise exception 'missing measurement accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.cf_claim_daily_credit('fasting');
    raise exception 'invalid kind accepted';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.cf_daily_credits(user_id,day,kind) values
      ('00000000-0000-4000-8000-000000000002',current_date,'sleep');
    raise exception 'direct insert allowed';
  exception when insufficient_privilege then null; end;
  if (select count(*) from public.cf_daily_credits) <> 3 then raise exception 'member1 count'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare r jsonb;
begin
  if (select count(*) from public.cf_daily_credits) <> 0 then raise exception 'cross member read'; end if;
  r:=public.cf_claim_daily_credit('measurement');
  if r#>>'{event,xp}' <> '5' or r#>>'{event,coins}' <> '1' then raise exception 'measurement reward'; end if;
  begin
    perform public.cf_claim_daily_credit('movement');
    raise exception 'movement during recovery accepted';
  exception when invalid_parameter_value then null; end;
  perform public.cf_claim_daily_credit('rest');
  perform public.cf_claim_daily_credit('meal');
  perform public.cf_claim_daily_credit('sleep');
  if (select sum(coins) from public.cf_daily_credits) <> 4 or
     (select sum(xp) from public.cf_daily_credits) <> 11 or
     (select sum(food) from public.cf_daily_credits) <> 2 then raise exception 'reward totals'; end if;
  begin
    update public.cf_daily_credits set kind='rest';
    raise exception 'direct update allowed';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.cf_daily_credits;
    raise exception 'direct delete allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  if (select count(*) from public.cf_daily_credits) <> 0 then raise exception 'unbound read'; end if;
  begin
    perform public.cf_claim_daily_credit('meal');
    raise exception 'unbound claim allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin
    perform public.cf_claim_daily_credit('meal');
    raise exception 'anonymous claim allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform count(*) from public.cf_daily_credits;
    raise exception 'anonymous read allowed';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
