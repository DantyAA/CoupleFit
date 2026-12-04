\set ON_ERROR_STOP on
begin;
do $$
declare u uuid:='00000000-0000-4000-8000-000000000001'; v uuid:='00000000-0000-4000-8000-000000000002';
  s date:=date '2026-12-02'; p jsonb; a jsonb;
begin
  insert into public.cf_stage_goals(user_id,stage_start,version,mode,target) values
    (u,s,1,'observe',7),(u,s,2,'recover',2),(v,s,1,'maintain',4),(u,s+14,1,'maintain',5);
  insert into public.cf_daily_credits(user_id,day,kind) values
    (u,s-1,'rest'),(u,s,'measurement'),(u,s,'meal'),
    (u,s+1,'rest'),(u,s+2,'meal'),(u,s+2,'sleep'),
    (u,s+3,'measurement'),(u,s+13,'rest'),(u,s+14,'rest'),(v,s,'rest');
  if public.cf_current_stage_progress_at(u,s-1) is not null then raise exception 'prestart stage'; end if;
  p:=public.cf_current_stage_progress_at(u,s);
  if p->>'care_days' is distinct from '0' or p->>'elapsed_days' is distinct from '1'
    or p->>'goal_version' is distinct from '2' or p->>'goal_mode' is distinct from 'recover'
    or p->>'goal_target' is distinct from '2' or p->>'met' is distinct from 'false'
    then raise exception 'initial progress %',p; end if;
  p:=public.cf_current_stage_progress_at(u,s+2);
  if p->>'care_days' is distinct from '2' or p->>'rest_days' is distinct from '1'
    or p->>'met' is distinct from 'true' or p->>'stage_end' is distinct from (s+13)::text
    or p->>'elapsed_days' is distinct from '3' then raise exception 'current progress %',p; end if;
  p:=public.cf_current_stage_progress_at(v,s+2);
  if p->>'care_days' is distinct from '1' or p->>'goal_target' is distinct from '4'
    then raise exception 'member isolation %',p; end if;
  p:=public.cf_current_stage_progress_at(u,s+13);
  a:=public.cf_stage_assess(u,s,s+14);
  if (p->'care_days',p->'rest_days',p->'met',p->'goal_version') is distinct from
     (a->'care_days',a->'rest_days',a->'met',a->'goal_version') then raise exception 'completed stage disagreement % %',p,a; end if;
  p:=public.cf_current_stage_progress_at(u,s+14);
  if p->>'stage_start' is distinct from (s+14)::text or p->>'care_days' is distinct from '1'
    or p->>'rest_days' is distinct from '1' or p->>'goal_target' is distinct from '5'
    or p->>'elapsed_days' is distinct from '1' then raise exception 'next stage %',p; end if;
  p:=public.cf_current_stage_progress_at(v,s+14);
  if p->>'care_days' is distinct from '0' or p->>'goal_target' is distinct from '7'
    or p->>'goal_version' is distinct from '0' then raise exception 'next stage default %',p; end if;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=(statement_timestamp() at time zone 'UTC')::date; p jsonb; w jsonb; c jsonb;
  s date;
begin
  p:=public.cf_current_stage_progress();
  if p->>'server_day' is distinct from d::text or p->>'rule_version' is distinct from '1'
    then raise exception 'server clock %',p; end if;
  if d>=date '2026-12-02' then
    s:=date '2026-12-02'+((d-date '2026-12-02')/14)*14;
    if p#>>'{stage,stage_start}' is distinct from s::text or p#>>'{stage,care_days}' is distinct from '0'
      then raise exception 'initial snapshot %',p; end if;
    perform public.cf_save_current_stage_goal(s,0,'recover',1);
    perform public.cf_claim_daily_credit('rest');
    w:=public.cf_game_wallet(); c:=public.cf_care_wallet();
    p:=public.cf_current_stage_progress();
    if p#>>'{stage,care_days}' is distinct from '1' or p#>>'{stage,rest_days}' is distinct from '1'
      or p#>>'{stage,goal_version}' is distinct from '1' or p#>>'{stage,met}' is distinct from 'true'
      then raise exception 'live recovery %',p; end if;
    if public.cf_current_stage_progress() is distinct from p or public.cf_game_wallet() is distinct from w
      or public.cf_care_wallet() is distinct from c then raise exception 'read changed resources'; end if;
    if exists(select 1 from public.cf_stage_reviews where stage_start=s) then raise exception 'read created review'; end if;
  end if;
  begin perform public.cf_current_stage_progress_at(auth.uid(),d); raise exception 'private clock exposed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
  if (statement_timestamp() at time zone 'UTC')::date>=date '2026-12-02' and
    (public.cf_current_stage_progress()#>>'{stage,care_days}' is distinct from '0'
      or public.cf_current_stage_progress()#>>'{stage,goal_version}' is distinct from '0')
    then raise exception 'cross member leak'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true);
do $$ begin
  begin perform public.cf_current_stage_progress(); raise exception 'nonmember read'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_current_stage_progress(); raise exception 'anonymous read'; exception when insufficient_privilege then null; end;
end $$;
rollback;
