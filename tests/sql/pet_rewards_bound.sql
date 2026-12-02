\set ON_ERROR_STOP on
begin;
-- Synthetic qualifying days; the transaction rolls back every change.
insert into public.cf_daily_credits(user_id,day,kind)
select '00000000-0000-4000-8000-000000000001'::uuid,(now() at time zone 'UTC')::date-i,'rest'
from generate_series(1,6) i;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare actor uuid:='00000000-0000-4000-8000-000000000001'; other uuid:='00000000-0000-4000-8000-000000000002'; d date:=(now() at time zone 'UTC')::date; r jsonb;
begin
 perform public.cf_adopt_game_pet('1f430');
 begin perform public.cf_claim_pet_credit_bound(other,'rest','1f430',d); raise exception 'wrong actor credit accepted'; exception when insufficient_privilege then null; end;
 begin perform public.cf_claim_care_milestones_bound(other); raise exception 'wrong actor milestone accepted'; exception when insufficient_privilege then null; end;
 begin perform public.cf_redeem_care_keepsake_bound(other,'1f430'); raise exception 'wrong actor redemption accepted'; exception when insufficient_privilege then null; end;
 begin perform public.cf_claim_pet_credit_bound(null,'rest','1f430',d); raise exception 'null actor accepted'; exception when insufficient_privilege then null; end;
 r:=public.cf_claim_pet_credit_bound(actor,'rest','1f430',d);
 if r->>'actor_id'<>actor::text or r#>>'{result,inserted}'<>'true' or r#>>'{result,event,kind}'<>'rest' or r#>>'{result,assignment,species}'<>'1f430' then raise exception 'unexpected credit %',r; end if;
 r:=public.cf_claim_pet_credit_bound(actor,'movement','1f430',d);
 if r#>>'{result,inserted}'<>'false' or r#>>'{result,event,kind}'<>'rest' then raise exception 'credit replay %',r; end if;
 r:=public.cf_claim_care_milestones_bound(actor);
 if r->>'actor_id'<>actor::text or r#>>'{result,new_tokens}'<>'1' then raise exception 'unexpected milestone %',r; end if;
 r:=public.cf_claim_care_milestones_bound(actor);
 if r#>>'{result,new_tokens}'<>'0' then raise exception 'milestone replay %',r; end if;
 r:=public.cf_redeem_care_keepsake_bound(actor,'1f430');
 if r->>'actor_id'<>actor::text or r#>>'{result,inserted}'<>'true' then raise exception 'unexpected redemption %',r; end if;
 r:=public.cf_redeem_care_keepsake_bound(actor,'1f430');
 if r#>>'{result,inserted}'<>'false' then raise exception 'redemption replay %',r; end if;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.cf_claim_pet_credit_bound('00000000-0000-4000-8000-000000000001','rest','1f430',(now() at time zone 'UTC')::date); raise exception 'anonymous credit accepted'; exception when insufficient_privilege then null; end;
 begin perform public.cf_claim_care_milestones_bound('00000000-0000-4000-8000-000000000001'); raise exception 'anonymous milestone accepted'; exception when insufficient_privilege then null; end;
 begin perform public.cf_redeem_care_keepsake_bound('00000000-0000-4000-8000-000000000001','1f430'); raise exception 'anonymous redemption accepted'; exception when insufficient_privilege then null; end;
end $$;
rollback;
