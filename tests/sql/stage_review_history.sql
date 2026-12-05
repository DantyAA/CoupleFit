\set ON_ERROR_STOP on
begin;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare s date:=date '2026-12-02'; u uuid:=auth.uid(); p jsonb; q jsonb; h jsonb; a jsonb;
begin
  h:=public.cf_stage_review_history(s);
  if h->>'latest_revision' is distinct from '0' or h->'earliest_revision' is distinct from 'null'::jsonb
     or h->'versions' is distinct from '[]'::jsonb then raise exception 'empty history %',h; end if;
  insert into public.cf_daily_credits(user_id,day,kind) values(u,s,'rest');
  p:=public.cf_stage_preview_at(s,s+14);
  a:=public.cf_stage_confirm_at(s,'recover',0,p->'report',s+14);
  if a->>'new_tokens' is distinct from '1' then raise exception 'first award %',a; end if;
  h:=public.cf_stage_review_history(s);
  if h->>'history_complete' is distinct from 'true' or h->>'latest_revision' is distinct from '1'
    or h#>'{versions,0,report}' is distinct from p->'report' or h#>>'{versions,0,awarded}' is distinct from 'true'
    or jsonb_array_length(h->'versions')<>1 then raise exception 'first history %',h; end if;
  a:=public.cf_stage_confirm_at(s,'recover',0,p->'report',s+14);
  if a->>'new_tokens' is distinct from '0' or public.cf_stage_review_history(s) is distinct from h
    then raise exception 'retry altered history'; end if;
  insert into public.cf_daily_credits(user_id,day,kind) values(u,s+1,'rest');
  q:=public.cf_stage_preview_at(s,s+14);
  if public.cf_stage_review_history(s) is distinct from h then raise exception 'preview altered archive'; end if;
  begin
    perform public.cf_stage_confirm_at(s,'adjust',1,p->'report',s+14);
    raise exception 'stale report accepted';
  exception when serialization_failure then null; end;
  if public.cf_stage_review_history(s) is distinct from h then raise exception 'failed request altered archive'; end if;
  a:=public.cf_stage_confirm_at(s,'adjust',1,q->'report',s+14);
  if a->>'new_tokens' is distinct from '0' or a#>>'{review,revision}' is distinct from '2' then raise exception 'second confirmation %',a; end if;
  h:=public.cf_stage_review_history(s);
  if h->>'latest_revision' is distinct from '2' or h->>'earliest_revision' is distinct from '1'
     or h->>'history_complete' is distinct from 'true' or jsonb_array_length(h->'versions')<>2
     or h#>'{versions,0,report}' is distinct from p->'report'
     or h#>'{versions,1,report}' is distinct from q->'report'
     or h#>>'{versions,0,action}' is distinct from 'recover'
     or h#>>'{versions,1,action}' is distinct from 'adjust'
     or h#>>'{versions,1,awarded}' is distinct from 'true'
     then raise exception 'second history %',h; end if;
  if public.cf_care_wallet()->>'tokens' is distinct from '1' then raise exception 'history duplicated reward'; end if;
  begin update public.cf_stage_reviews set action='consult' where user_id=u and stage_start=s;
    raise exception 'unversioned update accepted'; exception when invalid_parameter_value then null; end;
  begin update public.cf_stage_reviews set revision=3,awarded_at=null where user_id=u and stage_start=s;
    raise exception 'award removal accepted'; exception when invalid_parameter_value then null; end;
  if public.cf_stage_review_history(s) is distinct from h then raise exception 'rejected update altered history'; end if;
end $$;
set local role authenticated;
do $$ begin
  if (select count(*) from public.cf_stage_review_versions)<>2 then raise exception 'own RLS'; end if;
  begin update public.cf_stage_review_versions set action='consult'; raise exception 'direct update';
    exception when insufficient_privilege then null; end;
  begin delete from public.cf_stage_review_versions; raise exception 'direct delete';
    exception when insufficient_privilege then null; end;
  begin insert into public.cf_stage_review_versions(user_id,stage_start,revision,action,report,reviewed_at)
    values(auth.uid(),date '2026-12-02',3,'consult','{}',now()); raise exception 'direct insert';
    exception when insufficient_privilege then null; end;
  begin perform public.cf_stage_review_history(date '2026-12-03'); raise exception 'unaligned stage';
    exception when invalid_parameter_value then null; end;
  if public.cf_stage_review_history(date '2026-12-16')->>'latest_revision' is distinct from '0'
    then raise exception 'other member seed exposed'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare h jsonb;
begin
  if (select count(*) from public.cf_stage_review_versions)<>1
    or public.cf_stage_review_history(date '2026-12-02')->>'latest_revision' is distinct from '0' then raise exception 'member isolation'; end if;
  h:=public.cf_stage_review_history(date '2026-12-16');
  if h->>'latest_revision' is distinct from '3' or h->>'earliest_revision' is distinct from '3'
    or h->>'history_complete' is distinct from 'false' or jsonb_array_length(h->'versions')<>1
    or h#>'{versions,0,report}' is distinct from '{"legacy_fixture":true}'::jsonb
    or h#>>'{versions,0,action}' is distinct from 'adjust'
    or h#>>'{versions,0,awarded}' is distinct from 'false'
    then raise exception 'legacy backfill %',h; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_stage_review_history(date '2026-12-02'); raise exception 'unbound history';
    exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_stage_review_history(date '2026-12-02'); raise exception 'anonymous history';
    exception when insufficient_privilege then null; end;
end $$;
rollback;
-- Remove only the synthetic pre-migration fixture from the disposable CI database.
delete from public.cf_stage_reviews where user_id='00000000-0000-4000-8000-000000000002'
  and stage_start=date '2026-12-16' and report='{"legacy_fixture":true}'::jsonb;
do $$ begin
  if exists(select 1 from public.cf_stage_review_versions) then raise exception 'fixture cleanup failed'; end if;
end $$;
