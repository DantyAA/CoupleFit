\set ON_ERROR_STOP on
begin;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare s date:=date '2026-12-02'; p jsonb; q jsonb; r jsonb; u uuid:=auth.uid();
begin
  perform public.cf_stage_save_goal_at('observe',7,s);
  insert into public.cf_daily_credits(user_id,day,kind) values(u,s,'rest');
  p:=public.cf_stage_preview_at(s,s+14);
  if p->>'revision' is distinct from '0' or p->>'awarded' is distinct from 'false'
    or p#>>'{report,rest_days}' is distinct from '1' then raise exception 'preview %',p; end if;
  if public.cf_care_wallet()->>'tokens' is distinct from '0' then raise exception 'preview minted'; end if;
  r:=public.cf_stage_confirm_at(s,'recover',0,p->'report',s+14);
  if r->>'new_tokens' is distinct from '1' or r#>>'{review,revision}' is distinct from '1' then raise exception 'recovery confirm %',r; end if;
  r:=public.cf_stage_confirm_at(s,'recover',0,p->'report',s+14);
  if r->>'new_tokens' is distinct from '0' or r#>>'{review,revision}' is distinct from '1' then raise exception 'retry %',r; end if;
  begin perform public.cf_stage_confirm_at(s,'adjust',0,p->'report',s+14); raise exception 'stale action accepted';
  exception when serialization_failure then null; end;
  q:=public.cf_stage_preview_at(s,s+14);
  if q->>'revision' is distinct from '1' or q->>'action' is distinct from 'recover' or q->>'awarded' is distinct from 'true' then raise exception 'saved preview %',q; end if;
  insert into public.cf_daily_credits(user_id,day,kind) values(u,s+1,'rest');
  begin perform public.cf_stage_confirm_at(s,'adjust',1,q->'report',s+14); raise exception 'changed report accepted';
  exception when serialization_failure then null; end;
  q:=public.cf_stage_preview_at(s,s+14);
  r:=public.cf_stage_confirm_at(s,'adjust',1,q->'report',s+14);
  if r->>'new_tokens' is distinct from '0' or r#>>'{review,revision}' is distinct from '2'
    or r#>>'{review,awarded_at}' is null then raise exception 'preserved award %',r; end if;
  if public.cf_care_wallet()->>'tokens' is distinct from '1' then raise exception 'wallet changed'; end if;
  begin perform public.cf_stage_preview_at(s,s+13); raise exception 'early preview'; exception when invalid_parameter_value then null; end;
  begin perform public.cf_stage_confirm_at(s,'recover',2,'{}',s+14); raise exception 'forged report'; exception when serialization_failure then null; end;
end $$;
set local role authenticated;
do $$ begin
  begin perform public.cf_save_stage_goal('observe',1); raise exception 'legacy goal write'; exception when insufficient_privilege then null; end;
  begin perform public.cf_review_stage(date '2026-12-02','recover'); raise exception 'legacy review write'; exception when insufficient_privilege then null; end;
  begin perform public.cf_stage_confirm_at(date '2026-12-02','recover',0,'{}',date '2027-01-01'); raise exception 'clock spoof'; exception when insufficient_privilege then null; end;
  begin perform public.cf_stage_preview_at(date '2026-12-02',date '2027-01-01'); raise exception 'preview clock spoof'; exception when insufficient_privilege then null; end;
  begin perform public.cf_stage_review_preview(date '2099-01-01'); raise exception 'future preview'; exception when invalid_parameter_value then null; end;
  begin perform public.cf_confirm_stage_review(date '2099-01-01','recover',0,'{}'); raise exception 'future confirm'; exception when invalid_parameter_value then null; end;
  begin update public.cf_stage_reviews set revision=99; raise exception 'direct revision'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
  if (select count(*) from public.cf_stage_reviews)<>0 or public.cf_care_wallet()->>'tokens' is distinct from '0' then raise exception 'cross-member review'; end if;
end $$;
reset role;
do $$ declare p jsonb; begin
  p:=public.cf_stage_preview_at(date '2026-12-02',date '2026-12-16');
  if p->>'revision' is distinct from '0' or p#>>'{report,rest_days}' is distinct from '0' then raise exception 'other member preview %',p; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_stage_review_preview(date '2026-12-02'); raise exception 'unbound preview'; exception when insufficient_privilege then null; end;
  begin perform public.cf_confirm_stage_review(date '2026-12-02','recover',0,'{}'); raise exception 'unbound confirm'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_stage_review_preview(date '2026-12-02'); raise exception 'anonymous preview'; exception when insufficient_privilege then null; end;
  begin perform public.cf_confirm_stage_review(date '2026-12-02','recover',0,'{}'); raise exception 'anonymous confirm'; exception when insufficient_privilege then null; end;
end $$;
rollback;
