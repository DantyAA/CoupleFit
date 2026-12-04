\set ON_ERROR_STOP on
begin;
-- Synthetic fixtures only. Roll back before concurrent tests.
insert into public.cf_game_pets(user_id,species) values
 ('00000000-0000-4000-8000-000000000001','1f430'),
 ('00000000-0000-4000-8000-000000000002','1f431');
insert into public.cf_daily_credits(user_id,day,kind) values
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date,'rest'),
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date-13,'meal'),
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date-14,'sleep'),
 ('00000000-0000-4000-8000-000000000002',(now() at time zone 'UTC')::date,'meal');
insert into public.cf_pet_credit_assignments(user_id,day,slot,species) values
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date,'activity','1f430');
insert into public.cf_game_spends(user_id,request_id,species,day,item) values
 ('00000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','1f430',(now() at time zone 'UTC')::date,'treat'),
 ('00000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','1f431',(now() at time zone 'UTC')::date,'treat');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=(now() at time zone 'UTC')::date; r jsonb; prior jsonb; wallet jsonb;
begin
 wallet:=public.cf_game_snapshot();
 r:=public.cf_resource_history(d);
 if (r->>'start_day')::date<>d-13 or (r->>'end_day')::date<>d or (r->>'server_day')::date<>d then raise exception 'wrong date window %',r; end if;
 if jsonb_array_length(r->'credits')<>2 or jsonb_array_length(r->'spends')<>1 then raise exception 'window or owner leak %',r; end if;
 if r#>>'{credits,0,kind}'<>'rest' or r#>>'{credits,0,species}'<>'1f430' or (r#>>'{credits,0,xp}')::int<>2 or (r#>>'{credits,0,coins}')::int<>1 then raise exception 'recovery provenance %',r; end if;
 if r#>'{credits,1,species}' is distinct from 'null'::jsonb or (r#>>'{credits,1,food}')::int<>1 then raise exception 'unassigned credit %',r; end if;
 if r#>>'{spends,0,item}'<>'treat' or r#>>'{spends,0,request_id}'<>'20000000-0000-4000-8000-000000000001' or (r#>>'{spends,0,food}')::int<>1 then raise exception 'spend provenance %',r; end if;
 prior:=public.cf_resource_history(d-14);
 if jsonb_array_length(prior->'credits')<>1 or prior#>>'{credits,0,kind}'<>'sleep' or prior->'spends'<>'[]'::jsonb then raise exception 'prior window %',prior; end if;
 if public.cf_resource_history(d) is distinct from r or public.cf_game_snapshot() is distinct from wallet then raise exception 'read changed resources'; end if;
 begin perform public.cf_resource_history(d+1); raise exception 'future accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_resource_history(null); raise exception 'null accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_resource_history('-infinity'::date); raise exception 'infinity accepted'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare r jsonb:=public.cf_resource_history((now() at time zone 'UTC')::date);
begin
 if jsonb_array_length(r->'credits')<>1 or r#>>'{credits,0,kind}'<>'meal' or jsonb_array_length(r->'spends')<>1 or r#>>'{spends,0,species}'<>'1f431' then raise exception 'second member isolation %',r; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.cf_resource_history(current_date); raise exception 'unbound accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.cf_resource_history(current_date); raise exception 'anon accepted'; exception when insufficient_privilege then null; end;
end $$;
rollback;
