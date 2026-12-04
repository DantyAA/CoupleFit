\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=(statement_timestamp() at time zone 'UTC')::date; s jsonb; e jsonb;
begin
  s:=public.cf_daily_recovery_status();
  if s->>'revision' is distinct from '0' or s->>'movement_blocked' is distinct from 'false' then raise exception 'default %',s; end if;
  s:=public.cf_set_daily_recovery(d,0,true);
  if s->>'revision' is distinct from '1' or s->>'movement_blocked' is distinct from 'true' then raise exception 'set %',s; end if;
  if public.cf_set_daily_recovery(d,0,true)->>'revision' is distinct from '1' then raise exception 'retry changed revision'; end if;
  begin perform public.cf_set_daily_recovery(d,0,false); raise exception 'stale change accepted';
  exception when serialization_failure then null; end;
  begin perform public.cf_set_daily_recovery(d-1,1,false); raise exception 'past change accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_set_daily_recovery(d+1,1,true); raise exception 'future change accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_set_daily_recovery(d,1,null); raise exception 'null choice accepted';
  exception when invalid_parameter_value then null; end;
  begin update public.cf_daily_recovery set recovery=false; raise exception 'direct write accepted';
  exception when insufficient_privilege then null; end;
  perform public.cf_adopt_game_pet('1f430');
  begin perform public.cf_claim_pet_credit('movement','1f430',d); raise exception 'movement bypassed choice';
  exception when invalid_parameter_value then null; end;
  if exists(select 1 from public.cf_daily_credits) then raise exception 'choice or rejected claim issued credit'; end if;
  e:=public.cf_claim_pet_credit('rest','1f430',d);
  if e#>>'{event,kind}' is distinct from 'rest' or e#>>'{event,xp}' is distinct from '2'
     or e#>>'{event,coins}' is distinct from '1' then raise exception 'recovery reward %',e; end if;
  s:=public.cf_set_daily_recovery(d,1,false);
  if s->>'revision' is distinct from '2' or s->>'movement_blocked' is distinct from 'false' then raise exception 'resume %',s; end if;
  e:=public.cf_claim_pet_credit('movement','1f430',d);
  if e->>'inserted' is distinct from 'false' or e#>>'{event,kind}' is distinct from 'rest' then raise exception 'activity replay %',e; end if;
  if public.cf_game_snapshot()->>'coins' is distinct from '1' or public.cf_game_snapshot()#>>'{pets,0,xp}' is distinct from '2'
     then raise exception 'reward duplicated'; end if;
  perform public.cf_save_current_stage_goal((public.cf_game_snapshot()#>>'{stage_goal,stage_start}')::date,0,'recover',7);
  if public.cf_daily_recovery_status()->>'movement_blocked' is distinct from 'true' then raise exception 'stage protection bypass'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare d date:=(statement_timestamp() at time zone 'UTC')::date; s jsonb;
begin
  if exists(select 1 from public.cf_daily_recovery) then raise exception 'other member choice visible'; end if;
  s:=public.cf_set_daily_recovery(d,0,true);
  if s->>'revision' is distinct from '1' then raise exception 'member not independent'; end if;
  s:=public.cf_set_daily_recovery(d,1,false);
  if s->>'recovery' is distinct from 'false' or s->>'protected' is distinct from 'true' or s->>'movement_blocked' is distinct from 'true' then raise exception 'special state bypass %',s; end if;
  begin perform public.cf_claim_daily_credit('movement'); raise exception 'special state movement accepted';
  exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_daily_recovery_status(); raise exception 'unbound read accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_set_daily_recovery((statement_timestamp() at time zone 'UTC')::date,0,true); raise exception 'unbound write accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_daily_recovery_status(); raise exception 'anon read accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_set_daily_recovery((statement_timestamp() at time zone 'UTC')::date,0,true); raise exception 'anon write accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
