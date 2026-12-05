\set ON_ERROR_STOP on
begin;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare u uuid:=auth.uid(); v uuid:='00000000-0000-4000-8000-000000000002';
  s date:=date '2026-12-02'; p jsonb; q jsonb; h jsonb; w jsonb; c jsonb; a jsonb;
begin
  insert into public.cf_daily_credits(user_id,day,kind) values
    (u,s-1,'rest'),(u,s,'measurement'),(u,s,'meal'),
    (u,s+1,'rest'),(u,s+2,'meal'),(u,s+2,'movement'),(u,s+2,'sleep'),
    (u,s+3,'measurement'),(u,s+13,'sleep'),(u,s+14,'rest'),(v,s,'rest');
  w:=public.cf_game_wallet(); c:=public.cf_care_wallet();
  p:=public.cf_current_stage_progress_at(u,s+2);
  if p->'habit_evidence' is distinct from '{"rule_version":1,"recorded_days":3,"meal_days":2,"movement_days":1,"rest_days":1,"sleep_days":1}'::jsonb
    or p->>'care_days' is distinct from '2' or p->>'rest_days' is distinct from '1'
    then raise exception 'current coverage %',p; end if;
  p:=public.cf_current_stage_progress_at(u,s+13);
  q:=public.cf_stage_preview_at(s,s+14);
  if p->'habit_evidence' is distinct from q#>'{report,habit_evidence}'
    or p->'habit_evidence' is distinct from '{"rule_version":1,"recorded_days":4,"meal_days":2,"movement_days":1,"rest_days":1,"sleep_days":2}'::jsonb
    then raise exception 'completed coverage % %',p,q; end if;
  if public.cf_current_stage_progress_at(v,s+13)->'habit_evidence'
    is distinct from '{"rule_version":1,"recorded_days":1,"meal_days":0,"movement_days":0,"rest_days":1,"sleep_days":0}'::jsonb
    then raise exception 'member coverage leak'; end if;
  if public.cf_current_stage_progress_at(u,s+14)#>>'{habit_evidence,recorded_days}' is distinct from '1'
    then raise exception 'stage boundary'; end if;
  if public.cf_game_wallet() is distinct from w or public.cf_care_wallet() is distinct from c
    then raise exception 'coverage read changed wallet'; end if;
  a:=public.cf_stage_confirm_at(s,'recover',0,q->'report',s+14);
  if a->>'new_tokens' is distinct from '1' then raise exception 'recovery award %',a; end if;
  h:=public.cf_stage_review_history(s);
  if h#>'{versions,0,report,habit_evidence}' is distinct from q#>'{report,habit_evidence}' then raise exception 'coverage not archived'; end if;
  a:=public.cf_stage_confirm_at(s,'recover',0,q->'report',s+14);
  if a->>'new_tokens' is distinct from '0' or public.cf_stage_review_history(s) is distinct from h
    then raise exception 'retry changed archive or award'; end if;
  insert into public.cf_daily_credits(user_id,day,kind) values(u,s+4,'sleep');
  p:=public.cf_stage_preview_at(s,s+14);
  if p#>>'{report,habit_evidence,recorded_days}' is distinct from '5'
    or public.cf_stage_review_history(s) is distinct from h then raise exception 'historical coverage overwritten'; end if;
  begin
    perform public.cf_stage_confirm_at(s,'adjust',1,q->'report',s+14);
    raise exception 'stale coverage accepted';
  exception when serialization_failure then null; end;
  a:=public.cf_stage_confirm_at(s,'adjust',1,p->'report',s+14);
  if a->>'new_tokens' is distinct from '0' or public.cf_care_wallet()->>'tokens' is distinct from '1'
    then raise exception 'classification repeated reward'; end if;
  h:=public.cf_stage_review_history(s);
  if h#>'{versions,0,report,habit_evidence}' is distinct from q#>'{report,habit_evidence}'
    or h#>'{versions,1,report,habit_evidence}' is distinct from p#>'{report,habit_evidence}'
    then raise exception 'version coverage changed'; end if;
end $$;
set local role authenticated;
do $$ begin
  begin
    perform public.cf_stage_habit_evidence('00000000-0000-4000-8000-000000000002',date '2026-12-02',date '2026-12-15');
    raise exception 'private coverage helper exposed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
  if public.cf_stage_review_history(date '2026-12-02')->>'latest_revision' is distinct from '0'
    then raise exception 'other member history exposed'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_current_stage_progress(); raise exception 'anonymous progress';
    exception when insufficient_privilege then null; end;
end $$;
rollback;
