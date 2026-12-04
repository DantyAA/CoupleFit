\set ON_ERROR_STOP on
begin;
-- Synthetic history fixtures, not production claims. All rolled back.
insert into public.cf_game_pets(user_id,species) values
 ('00000000-0000-4000-8000-000000000001','1f430'),
 ('00000000-0000-4000-8000-000000000002','1f431');
insert into public.cf_care_milestones(user_id,tier,created_at) values
 ('00000000-0000-4000-8000-000000000001',1,now()-interval '14 days'),
 ('00000000-0000-4000-8000-000000000001',2,now()-interval '13 days'),
 ('00000000-0000-4000-8000-000000000002',1,now());
insert into public.cf_stage_reviews(user_id,stage_start,action,report,reviewed_at,awarded_at) values
 ('00000000-0000-4000-8000-000000000001','2026-12-02','recover','{}',now(),now()-interval '14 days'),
 ('00000000-0000-4000-8000-000000000001','2026-12-16','consult','{}',now(),null);
insert into public.cf_care_keepsakes(user_id,species,created_at) values
 ('00000000-0000-4000-8000-000000000001','1f430',now()),
 ('00000000-0000-4000-8000-000000000002','1f431',now());
insert into public.cf_daily_credits(user_id,day,kind) values
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date-20,'rest'),
 ('00000000-0000-4000-8000-000000000002',(now() at time zone 'UTC')::date,'meal');
insert into public.cf_wish_claims(user_id,earned_day,species,claimed_at) values
 ('00000000-0000-4000-8000-000000000001',(now() at time zone 'UTC')::date-20,'1f430',now()),
 ('00000000-0000-4000-8000-000000000002',(now() at time zone 'UTC')::date,'1f431',now());
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=(now() at time zone 'UTC')::date; r jsonb; prev jsonb; w jsonb; cards jsonb; snap jsonb;
begin
 w:=public.cf_care_wallet(); cards:=public.cf_wish_collection(); snap:=public.cf_game_snapshot();
 r:=public.cf_resource_history_v2(d);
 if r->>'schema_version'<>'2' or ((r-'collection_events')||'{"schema_version":1}'::jsonb) is distinct from public.cf_resource_history(d) then raise exception 'v1 contract mismatch'; end if;
 if jsonb_array_length(r->'collection_events')<>3 then raise exception 'wrong window/owner %',r; end if;
 if r#>>'{collection_events,0,kind}'<>'keepsake_redemption' or r#>>'{collection_events,0,tokens}'<>'-1' then raise exception 'wrong redemption %',r; end if;
 if r#>>'{collection_events,1,kind}'<>'wish_selection' or (r#>>'{collection_events,1,earned_day}')::date<>d-20 or r#>>'{collection_events,1,tokens}'<>'0' then raise exception 'wrong delayed claim %',r; end if;
 if r#>>'{collection_events,2,kind}'<>'care_award' or r#>>'{collection_events,2,tier}'<>'2' then raise exception 'wrong cumulative award %',r; end if;
 prev:=public.cf_resource_history_v2(d-14);
 if jsonb_array_length(prev->'collection_events')<>2 or prev#>>'{collection_events,1,kind}'<>'stage_award' or prev#>>'{collection_events,1,stage_start}'<>'2026-12-02' then raise exception 'award date moved by later review %',prev; end if;
 if public.cf_resource_history_v2(d) is distinct from r or public.cf_care_wallet() is distinct from w or public.cf_wish_collection() is distinct from cards or public.cf_game_snapshot() is distinct from snap then raise exception 'read mutated resources'; end if;
 begin perform public.cf_resource_history_v2(d+1); raise exception 'future accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_resource_history_v2(null); raise exception 'null accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_resource_history_v2('infinity'::date); raise exception 'infinity accepted'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare r jsonb:=public.cf_resource_history_v2((now() at time zone 'UTC')::date);
begin
 if jsonb_array_length(r->'collection_events')<>3 or r#>>'{collection_events,0,tier}'<>'1' or r#>>'{collection_events,1,species}'<>'1f431' or r#>>'{collection_events,2,species}'<>'1f431' then raise exception 'second member isolation %',r; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.cf_resource_history_v2(current_date); raise exception 'unbound accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.cf_resource_history_v2(current_date); raise exception 'anon accepted'; exception when insufficient_privilege then null; end;
end $$;
rollback;
