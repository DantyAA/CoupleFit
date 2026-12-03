\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare r jsonb; d date:=(statement_timestamp() at time zone 'UTC')::date;
begin
  if d<date '2026-12-02' then raise exception 'fixture requires stage start'; end if;
  perform public.cf_adopt_game_pet('1f430');
  perform public.cf_save_current_stage_goal((public.cf_game_snapshot()#>>'{stage_goal,stage_start}')::date,0,'recover',7);
  begin perform public.cf_claim_daily_credit('movement'); raise exception 'recovery plan allowed movement';
  exception when invalid_parameter_value then null; end;
  if exists(select 1 from public.cf_daily_credits) then raise exception 'failed movement created credit'; end if;
  r:=public.cf_claim_pet_credit('rest','1f430',d);
  if r#>>'{event,goal_version}' is distinct from '1' or r#>>'{event,kind}' is distinct from 'rest'
     or r#>>'{event,xp}' is distinct from '2' or r#>>'{event,coins}' is distinct from '1' then
    raise exception 'recovery credit %',r; end if;
  perform public.cf_save_current_stage_goal((public.cf_game_snapshot()#>>'{stage_goal,stage_start}')::date,1,'maintain',8);
  r:=public.cf_claim_pet_credit('movement','1f430',d);
  if r->>'inserted' is distinct from 'false' or r#>>'{event,kind}' is distinct from 'rest'
     or r#>>'{event,goal_version}' is distinct from '1' then raise exception 'changed historical activity %',r; end if;
  r:=public.cf_claim_pet_credit('meal','1f430',d);
  if r#>>'{event,goal_version}' is distinct from '2' then raise exception 'new goal provenance %',r; end if;
  if public.cf_game_snapshot()->>'coins' is distinct from '2'
     or public.cf_game_snapshot()#>>'{pets,0,xp}' is distinct from '4' then raise exception 'credit duplication'; end if;
  begin update public.cf_daily_credits set goal_version=2; raise exception 'direct provenance write';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare r jsonb;
begin
  if exists(select 1 from public.cf_daily_credits) then raise exception 'other member credit visible'; end if;
  perform public.cf_save_current_stage_goal((public.cf_game_snapshot()#>>'{stage_goal,stage_start}')::date,0,'observe',7);
  begin perform public.cf_claim_daily_credit('movement'); raise exception 'special state allowed movement';
  exception when invalid_parameter_value then null; end;
  r:=public.cf_claim_daily_credit('rest');
  if r#>>'{event,goal_version}' is distinct from '1' or r#>>'{event,xp}' is distinct from '2'
    or r#>>'{event,coins}' is distinct from '1' then raise exception 'independent recovery %',r; end if;
end $$;
reset role;
-- Owner-only synthetic legacy credit remains valid without historical goal provenance.
insert into public.cf_daily_credits(user_id,day,kind)
values('00000000-0000-4000-8000-000000000001',(statement_timestamp() at time zone 'UTC')::date-1,'sleep');
do $$ begin
  if not exists(select 1 from public.cf_daily_credits where kind='sleep' and stage_start is null and goal_version is null)
    then raise exception 'legacy credit lost'; end if;
  begin
    delete from public.cf_stage_goals where user_id='00000000-0000-4000-8000-000000000001' and version=1;
    raise exception 'referenced goal deletion accepted';
  exception when foreign_key_violation then null; end;
end $$;
rollback;
