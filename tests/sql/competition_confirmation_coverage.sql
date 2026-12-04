\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare r jsonb; w jsonb; d date:=date '2026-12-02'; today date:=(statement_timestamp() at time zone 'UTC')::date;
  i integer; s date; e date; expected integer; fair integer;
begin
 r:=public.cf_competition_confirmation_coverage();
 if jsonb_array_length(r->'windows')<>5 or r->>'as_of' is distinct from today::text then raise exception 'window count/date %',r; end if;
 for i in 0..4 loop
   w:=r->'windows'->i;
   s:=d+case when i=4 then 0 else 7*i end;
   e:=s+case when i=4 then 27 else 6 end;
   expected:=greatest(0,least(today,e)-s+1);
   fair:=greatest(0,least(today,e,date '2026-12-09')-greatest(s,date '2026-12-05')+1);
   if (w->>'id')::integer is distinct from i+1 or w->>'start_day' is distinct from s::text
     or w->>'end_day' is distinct from e::text or (w->>'observed_days')::integer is distinct from expected
     or jsonb_array_length(w->'days')<>expected or (w->>'fair_observation_days')::integer is distinct from fair
     or w->>'both_confirmed_days' is distinct from '0' then raise exception 'empty window %',w; end if;
   if exists(select 1 from jsonb_array_elements(w->'days') x where (x->>'day')::date not between s and least(e,today)
     or x->>'both_confirmed' is distinct from 'false' or (x-'day'-'both_confirmed'-'fair_observation')<>'{}'::jsonb)
     then raise exception 'unexpected day or private fields %',w; end if;
 end loop;
 perform public.cf_save_management_evidence(d,0,'{"nutrition":"met","activity":"met","sleep":"partial","adaptation":"met"}');
 perform public.cf_set_management_share(d,0,1,'00000000-0000-4000-8000-000000000002');
 if public.cf_competition_confirmation_coverage() is distinct from r then raise exception 'one-way grant changed coverage'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare d date:=date '2026-12-02'; k jsonb; r jsonb;
begin
 r:=public.cf_competition_confirmation_coverage();
 perform public.cf_save_management_evidence(d,0,'{"nutrition":"met","activity":"met","sleep":"met","adaptation":"met"}');
 perform public.cf_set_management_share(d,0,1,'00000000-0000-4000-8000-000000000001');
 k:=public.cf_management_confirmation_preview(d)->'pair_key';
 perform public.cf_set_management_confirmation(d,0,k);
 if public.cf_competition_confirmation_coverage() is distinct from r then raise exception 'single confirmation counted'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=date '2026-12-02'; k jsonb; r jsonb; wallet jsonb;
begin
 wallet:=public.cf_game_wallet();
 k:=public.cf_management_confirmation_preview(d)->'pair_key';
 perform public.cf_set_management_confirmation(d,0,k);
 r:=public.cf_competition_confirmation_coverage();
 if r#>>'{windows,0,both_confirmed_days}' is distinct from '1' or r#>>'{windows,4,both_confirmed_days}' is distinct from '1'
   or r#>>'{windows,1,both_confirmed_days}' is distinct from '0' or r#>>'{windows,0,days,0,both_confirmed}' is distinct from 'true'
   or r#>>'{windows,0,fair_both_confirmed_days}' is distinct from '0' then raise exception 'confirmed coverage %',r; end if;
 if public.cf_competition_confirmation_coverage() is distinct from r then raise exception 'read not idempotent'; end if;
 perform set_config('cf_test.coverage',r::text,true);
 if public.cf_game_wallet() is distinct from wallet then raise exception 'coverage changed wallet'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare d date:=date '2026-12-02'; r jsonb;
begin
 if public.cf_competition_confirmation_coverage() is distinct from current_setting('cf_test.coverage')::jsonb then raise exception 'partners disagree'; end if;
 perform public.cf_save_management_evidence(d,1,'{"nutrition":"partial","activity":"met","sleep":"met","adaptation":"met"}');
 r:=public.cf_competition_confirmation_coverage();
 if r#>>'{windows,0,both_confirmed_days}' is distinct from '0' then raise exception 'stale evidence counted'; end if;
 perform public.cf_set_management_share(d,1,2,'00000000-0000-4000-8000-000000000001');
 if public.cf_competition_confirmation_coverage() is distinct from r then raise exception 'regrant reused confirmation'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true);
do $$ begin
 begin perform public.cf_competition_confirmation_coverage(); raise exception 'unbound read'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.cf_competition_confirmation_coverage(); raise exception 'anonymous read'; exception when insufficient_privilege then null; end;
end $$;
rollback;
