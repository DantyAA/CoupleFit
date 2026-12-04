\set ON_ERROR_STOP on
begin;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare u uuid:=auth.uid(); s date:=date '2027-01-13'; r jsonb; p jsonb; saved jsonb; wallet jsonb;
begin
  -- Three consistent dates per window, one implausible combination, one missing and one special day.
  insert into public.cf_records(user_id,day,weight,fat,muscle,water,sleep,period) values
    (u,s,160,25,32,55,8,false),(u,s+1,160,25,32,55,8,false),(u,s+2,160,25,32,55,8,false),
    (u,s+3,160,25,75,55,8,false),(u,s+4,160,25,null,55,8,false),(u,s+5,160,25,75,55,8,true),
    (u,s+7,158,24,32,55,8,false),(u,s+8,158,24,32,55,8,false),(u,s+9,158,24,32,55,8,false),
    ('00000000-0000-4000-8000-000000000002',s,120,30,20,55,8,false);
  insert into public.cf_daily_credits(user_id,day,kind) values(u,s,'rest');
  wallet:=public.cf_care_wallet();
  p:=public.cf_stage_preview_at(s,s+14); r:=p->'report';
  if r#>>'{joint,prior_n}' is distinct from '3' or r#>>'{joint,recent_n}' is distinct from '3'
    or r#>>'{joint,inconsistent}' is distinct from '1' or r#>>'{joint,ready}' is distinct from 'true'
    or r->>'special_days' is distinct from '1' or r->>'trend_available' is distinct from 'false'
    or (r#>>'{joint,metrics,fatMass,prior}')::numeric is distinct from 20::numeric
    or (r#>>'{joint,metrics,fatMass,recent}')::numeric is distinct from 18.96::numeric
    or (r#>>'{joint,metrics,muscle,delta}')::numeric is distinct from 0::numeric
    or r#>>'{metrics,weight,prior_n}' is distinct from '5' then raise exception 'joint observations %',r; end if;
  if public.cf_care_wallet() is distinct from wallet then raise exception 'read minted resources'; end if;
  saved:=public.cf_stage_confirm_at(s,'recover',0,r,s+14);
  if saved->>'new_tokens' is distinct from '1' or saved#>'{review,report}' is distinct from r then raise exception 'recovery/confirmation %',saved; end if;
  if public.cf_stage_confirm_at(s,'recover',0,r,s+14)->>'new_tokens' is distinct from '0' then raise exception 'repeat minted'; end if;
  -- Quality correction changes current report, not historical evidence or awarded tokens.
  update public.cf_records set muscle=32 where user_id=u and day=s+3;
  update public.cf_records set period=false,muscle=32 where user_id=u and day=s+5;
  p:=public.cf_stage_preview_at(s,s+14);
  if p#>>'{report,joint,inconsistent}' is distinct from '0' or p#>>'{report,trend_available}' is distinct from 'true'
    or (select report from public.cf_stage_reviews where user_id=u and stage_start=s) is distinct from r
    then raise exception 'correction or historical evidence %',p; end if;
  begin perform public.cf_stage_confirm_at(s,'recover',1,r,s+14); raise exception 'stale report accepted'; exception when serialization_failure then null; end;
  if (select count(*) from public.cf_records where user_id=u and day between s and s+13)<>9 then raise exception 'raw history lost'; end if;
  if public.cf_care_wallet()->>'tokens' is distinct from '1' then raise exception 'award lost'; end if;
  r:=public.cf_stage_assess('00000000-0000-4000-8000-000000000002',s,s+14);
  if r#>>'{joint,prior_n}' is distinct from '1' or r#>>'{joint,recent_n}' is distinct from '0'
    or r#>>'{joint,ready}' is distinct from 'false' or r#>'{joint,metrics}' is distinct from '{}'::jsonb then raise exception 'member isolation %',r; end if;
end $$;
set local role authenticated;
do $$ begin
  begin perform public.cf_stage_assess(auth.uid(),date '2027-01-13',date '2027-01-27'); raise exception 'private assessment exposed'; exception when insufficient_privilege then null; end;
end $$;
rollback;
