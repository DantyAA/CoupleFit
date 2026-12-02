\set ON_ERROR_STOP on
begin;
-- Six qualifying nonconsecutive days, one measurement-only day, one meal-only day,
-- and one future recovery day. No real health information.
insert into public.cf_daily_credits(user_id,day,kind)
select '00000000-0000-4000-8000-000000000001'::uuid,(now() at time zone 'UTC')::date-i,'rest'
from generate_series(2,12,2) i;
insert into public.cf_daily_credits(user_id,day,kind) values
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date-1,'measurement'),
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date-3,'meal'),
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date+1,'rest');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=(now() at time zone 'UTC')::date; r jsonb;
begin
  perform public.cf_adopt_game_pet('1f430');
  perform public.cf_adopt_game_pet('1f431');
  r:=public.cf_claim_care_milestones();
  if r->>'care_days'<>'6' or r->>'new_tokens'<>'0' then raise exception 'six days not enough %',r; end if;
  begin perform public.cf_redeem_care_keepsake('1f430'); raise exception 'unearned keepsake';
  exception when invalid_parameter_value then null; end;
  perform public.cf_claim_pet_credit('meal','1f430',d);
  if public.cf_care_wallet()->>'care_days'<>'6' then raise exception 'one slot not enough'; end if;
  perform public.cf_claim_pet_credit('sleep','1f430',d);
  r:=public.cf_claim_care_milestones();
  if r->>'care_days'<>'7' or r->>'new_tokens'<>'1' then raise exception 'seventh day %',r; end if;
  if public.cf_claim_care_milestones()->>'new_tokens'<>'0' then raise exception 'claim replay'; end if;
  r:=public.cf_redeem_care_keepsake('1f430');
  if r->>'inserted'<>'true' then raise exception 'redeem'; end if;
  if public.cf_redeem_care_keepsake('1f430')->>'inserted'<>'false' then raise exception 'redeem replay'; end if;
  r:=public.cf_care_wallet();
  if r->>'tokens'<>'0' or r->>'earned'<>'1' or r->>'spent'<>'1' or r->'keepsakes'<>'["1f430"]'::jsonb then raise exception 'wallet %',r; end if;
  begin perform public.cf_redeem_care_keepsake('1f431'); raise exception 'overdraw';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_redeem_care_keepsake('1f436'); raise exception 'unowned';
  exception when insufficient_privilege then null; end;
  begin insert into public.cf_care_milestones(user_id,tier) values(auth.uid(),99); raise exception 'direct award';
  exception when insufficient_privilege then null; end;
  begin delete from public.cf_care_keepsakes; raise exception 'direct refund';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_care_days(auth.uid()); raise exception 'private helper';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
  if public.cf_care_wallet()->>'earned'<>'0' or (select count(*) from public.cf_care_keepsakes)<>0
    or (select count(*) from public.cf_care_milestones)<>0 then raise exception 'cross account leak'; end if;
  perform public.cf_adopt_game_pet('1f430');
  perform public.cf_claim_pet_credit('rest','1f430',(now() at time zone 'UTC')::date);
  if public.cf_care_wallet()->>'care_days'<>'1' then raise exception 'recovery alone qualifies'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_claim_care_milestones(); raise exception 'unbound claim'; exception when insufficient_privilege then null; end;
  begin perform public.cf_care_wallet(); raise exception 'unbound wallet'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_claim_care_milestones(); raise exception 'anon claim'; exception when insufficient_privilege then null; end;
  begin perform public.cf_redeem_care_keepsake('1f430'); raise exception 'anon redeem'; exception when insufficient_privilege then null; end;
end $$;
rollback;
