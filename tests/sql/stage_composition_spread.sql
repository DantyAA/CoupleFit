\set ON_ERROR_STOP on
begin;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare u uuid:=auth.uid(); s date:=date '2027-01-13'; p jsonb; r jsonb; j jsonb; wallet jsonb; saved jsonb;
begin
  insert into public.cf_records(user_id,day,weight,fat,muscle,water,sleep,period) values
    (u,s,160,24,31,51,8,false),(u,s+1,160,25,32,52,8,false),(u,s+2,160,26,33,53,8,false),
    (u,s+3,160,25,75,99,8,false),(u,s+4,160,25,null,99,8,false),(u,s+5,160,25,32,99,8,true),
    (u,s+7,160,23,32,49,8,false),(u,s+8,160,24,33,null,8,false),(u,s+9,160,25,34,50,8,false),
    ('00000000-0000-4000-8000-000000000002',s,120,30,20,55,8,false);
  insert into public.cf_daily_credits(user_id,day,kind) values(u,s,'rest');
  wallet:=public.cf_care_wallet();
  p:=public.cf_stage_preview_at(s,s+14); r:=p->'report'; j:=r->'joint';
  if j#>'{spread,fatMass}' is distinct from '{"prior":{"min":19.2,"max":20.8},"recent":{"min":18.4,"max":20},"overlap":true}'::jsonb
     or j#>'{spread,muscle}' is distinct from '{"prior":{"min":31,"max":33},"recent":{"min":32,"max":34},"overlap":true}'::jsonb
     or j->'water' is distinct from '{"prior_n":3,"recent_n":2,"prior":null,"recent":null}'::jsonb
     or j->>'inconsistent' is distinct from '1' or j->>'ready' is distinct from 'true'
     or r->>'trend_available' is distinct from 'false'
     then raise exception 'composition spread or paired water %',r; end if;
  if public.cf_care_wallet() is distinct from wallet then raise exception 'read minted resources'; end if;
  saved:=public.cf_stage_confirm_at(s,'recover',0,r,s+14);
  if saved->>'new_tokens' is distinct from '1' or saved#>'{review,report}' is distinct from r then raise exception 'recovery award %',saved; end if;
  update public.cf_records set water=48 where user_id=u and day=s+8;
  update public.cf_records set muscle=35 where user_id=u and day between s+7 and s+9;
  p:=public.cf_stage_preview_at(s,s+14); j:=p#>'{report,joint}';
  if j->'water' is distinct from '{"prior_n":3,"recent_n":3,"prior":52,"recent":49}'::jsonb
    or j#>>'{spread,muscle,overlap}' is distinct from 'false'
    or (select report from public.cf_stage_reviews where user_id=u and stage_start=s) is distinct from r
    then raise exception 'updated observation or historical review %',p; end if;
  begin perform public.cf_stage_confirm_at(s,'recover',1,r,s+14); raise exception 'stale report accepted'; exception when serialization_failure then null; end;
  if public.cf_stage_confirm_at(s,'recover',1,p->'report',s+14)->>'new_tokens' is distinct from '0' then raise exception 'repeat award'; end if;
  j:=public.cf_stage_assess('00000000-0000-4000-8000-000000000002',s,s+14)->'joint';
  if j->>'ready' is distinct from 'false' or j ? 'spread' or j ? 'water' then raise exception 'insufficient/member isolation %',j; end if;
  if (select count(*) from public.cf_records where user_id=u and day between s and s+13)<>9 then raise exception 'history lost'; end if;
end $$;
set local role authenticated;
do $$ begin
  begin perform public.cf_stage_assess(auth.uid(),date '2027-01-13',date '2027-01-27'); raise exception 'private assessment exposed'; exception when insufficient_privilege then null; end;
end $$;
rollback;
