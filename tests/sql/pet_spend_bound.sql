\set ON_ERROR_STOP on
begin;
-- Synthetic credits: no health data or external services are used.
insert into public.cf_daily_credits(user_id,day,kind)
select '00000000-0000-4000-8000-000000000001'::uuid,(now() at time zone 'UTC')::date-i,'meal'
from generate_series(1,2) i;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare actor uuid:='00000000-0000-4000-8000-000000000001'; other uuid:='00000000-0000-4000-8000-000000000002';
 request_id uuid:='10000000-0000-4000-8000-000000000001'; d date:=(now() at time zone 'UTC')::date; r jsonb; before_wallet jsonb;
begin
 perform public.cf_adopt_game_pet('1f431');
 before_wallet:=public.cf_game_wallet();
 begin perform public.cf_spend_game_resource_bound(other,request_id,'1f431','treat',d); raise exception 'wrong actor accepted'; exception when insufficient_privilege then null; end;
 begin perform public.cf_spend_game_resource_bound(null,request_id,'1f431','treat',d); raise exception 'null actor accepted'; exception when insufficient_privilege then null; end;
 if public.cf_game_wallet()<>before_wallet or (select count(*) from public.cf_game_spends)<>0 then raise exception 'mismatch changed wallet or spends'; end if;
 r:=public.cf_spend_game_resource_bound(actor,request_id,'1f431','treat',d);
 if r->>'actor_id'<>actor::text or r#>>'{result,inserted}'<>'true' or r#>>'{result,spend,user_id}'<>actor::text or r#>>'{result,spend,request_id}'<>request_id::text or r#>>'{result,spend,item}'<>'treat' then raise exception 'unexpected receipt %',r; end if;
 r:=public.cf_spend_game_resource_bound(actor,request_id,'1f431','treat',d);
 if r#>>'{result,inserted}'<>'false' or (public.cf_game_wallet()->>'food')::integer<>1 or (select count(*) from public.cf_game_spends)<>1 then raise exception 'replay was not idempotent %',r; end if;
 begin perform public.cf_spend_game_resource_bound(actor,request_id,'1f431','trip',d); raise exception 'changed request accepted'; exception when invalid_parameter_value then null; end;
 -- Existing callers remain supported.
 r:=public.cf_spend_game_resource('10000000-0000-4000-8000-000000000002','1f431','treat',d);
 if r->>'inserted'<>'true' or (public.cf_game_wallet()->>'food')::integer<>0 then raise exception 'legacy RPC broke %',r; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.cf_spend_game_resource_bound('00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','1f431','treat',(now() at time zone 'UTC')::date); raise exception 'switched actor accepted'; exception when insufficient_privilege then null; end;
 if (select count(*) from public.cf_game_spends)<>0 then raise exception 'wrong account received a spend'; end if;
end $$;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 begin perform public.cf_spend_game_resource_bound('00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','1f431','treat',(now() at time zone 'UTC')::date); raise exception 'missing identity accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.cf_spend_game_resource_bound('00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','1f431','treat',(now() at time zone 'UTC')::date); raise exception 'anonymous accepted'; exception when insufficient_privilege then null; end;
end $$;
rollback;
