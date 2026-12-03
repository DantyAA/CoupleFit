\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare g jsonb; s date; r jsonb;
begin
 g:=public.cf_game_snapshot()->'stage_goal'; s:=(g->>'stage_start')::date;
 if s is null or g->>'version' is distinct from '0' or g->>'target' is distinct from '7' then raise exception 'default goal %',g; end if;
 r:=public.cf_save_current_stage_goal(s,0,'recover',5);
 if r->>'version' is distinct from '1' then raise exception 'first goal %',r; end if;
 r:=public.cf_save_current_stage_goal(s,0,'recover',5);
 if r->>'version' is distinct from '1' then raise exception 'replay %',r; end if;
 begin perform public.cf_save_current_stage_goal(s,0,'observe',8); raise exception 'stale overwrite'; exception when serialization_failure then null; end;
 begin perform public.cf_save_current_stage_goal(s-14,1,'observe',8); raise exception 'stale stage'; exception when serialization_failure then null; end;
 begin perform public.cf_save_current_stage_goal(s,1,'recover',15); raise exception 'invalid target'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_claim_daily_credit('movement'); raise exception 'movement in recovery'; exception when invalid_parameter_value then null; end;
 r:=public.cf_claim_daily_credit('rest');
 if r#>>'{event,goal_version}' is distinct from '1' or r#>>'{event,xp}' is distinct from '2' then raise exception 'recovery provenance %',r; end if;
 perform public.cf_save_current_stage_goal(s,1,'maintain',6);
 g:=public.cf_game_snapshot()->'stage_goal';
 if g->>'version' is distinct from '2' or g->>'target' is distinct from '6' then raise exception 'updated goal %',g; end if;
 r:=public.cf_claim_daily_credit('movement');
 if r->>'inserted' is distinct from 'false' or r#>>'{event,kind}' is distinct from 'rest' or r#>>'{event,goal_version}' is distinct from '1' then raise exception 'replayed event %',r; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if public.cf_game_snapshot()#>>'{stage_goal,version}' is distinct from '0' or public.cf_game_snapshot()->>'coins' is distinct from '0' then raise exception 'member leak'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.cf_save_current_stage_goal(current_date,0,'observe',7); raise exception 'anonymous save'; exception when insufficient_privilege then null; end;
end $$;
rollback;
