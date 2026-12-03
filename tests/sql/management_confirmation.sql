\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=date '2026-12-02'; r jsonb;
begin
 r:=public.cf_management_confirmation_preview(d);
 if r->>'pair_key' is not null or r->>'scores' is not null or r->>'both_confirmed' is distinct from 'false' then raise exception 'default privacy %',r; end if;
 perform public.cf_save_management_evidence(d,0,'{"nutrition":"met","activity":"met","sleep":"partial","adaptation":"met"}');
 perform public.cf_set_management_share(d,0,1,'00000000-0000-4000-8000-000000000002');
 begin perform public.cf_set_management_confirmation(d,0,'{}'); raise exception 'unshared report accepted'; exception when serialization_failure then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare d date:=date '2026-12-02'; r jsonb; k jsonb; wallet jsonb;
begin
 wallet:=public.cf_game_wallet();
 if public.cf_management_confirmation_preview(d)->>'scores' is not null then raise exception 'one-way grant exposed pair'; end if;
 perform public.cf_save_management_evidence(d,0,'{"nutrition":"met","activity":"met","sleep":"met","adaptation":"met"}');
 perform public.cf_set_management_share(d,0,1,'00000000-0000-4000-8000-000000000001');
 r:=public.cf_management_confirmation_preview(d); k:=r->'pair_key';
 if (r#>>'{scores,00000000-0000-4000-8000-000000000001}')::numeric is distinct from 87.5 or (r#>>'{scores,00000000-0000-4000-8000-000000000002}')::numeric is distinct from 100 then raise exception 'pair scores %',r; end if;
 perform set_config('cf_test.pair',k::text,true);
 r:=public.cf_set_management_confirmation(d,0,k);
 if r->>'version' is distinct from '1' or r->>'own_confirmed' is distinct from 'true' or r->>'both_confirmed' is distinct from 'false' then raise exception 'first confirm %',r; end if;
 if public.cf_set_management_confirmation(d,0,k) is distinct from r then raise exception 'confirmation replay changed'; end if;
 begin perform * from public.cf_management_confirmations; raise exception 'direct read'; exception when insufficient_privilege then null; end;
 begin update public.cf_management_confirmations set version=9; raise exception 'direct write'; exception when insufficient_privilege then null; end;
 if public.cf_game_wallet() is distinct from wallet then raise exception 'confirmation changed wallet'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=date '2026-12-02'; r jsonb; k jsonb:=current_setting('cf_test.pair')::jsonb;
begin
 r:=public.cf_management_confirmation_preview(d);
 if r->'pair_key' is distinct from k or r->>'partner_confirmed' is distinct from 'true' then raise exception 'pair disagreement %',r; end if;
 r:=public.cf_set_management_confirmation(d,0,k);
 if r->>'both_confirmed' is distinct from 'true' then raise exception 'mutual confirmation failed %',r; end if;
 r:=public.cf_set_management_confirmation(d,1,null);
 if r->>'version' is distinct from '2' or r->>'both_confirmed' is distinct from 'false' then raise exception 'withdrawal failed %',r; end if;
 begin perform public.cf_set_management_confirmation(d,0,k); raise exception 'stale confirmation resurrected'; exception when serialization_failure then null; end;
 perform public.cf_set_management_confirmation(d,2,k);
 perform public.cf_save_management_evidence(d,1,'{"nutrition":"met","activity":"met","sleep":"met","adaptation":"met"}');
 r:=public.cf_management_confirmation_preview(d);
 if r->>'pair_key' is not null or r->>'both_confirmed' is distinct from 'false' then raise exception 'edit not invalidated %',r; end if;
 perform public.cf_set_management_share(d,1,2,'00000000-0000-4000-8000-000000000002');
 r:=public.cf_management_confirmation_preview(d);
 if r->>'both_confirmed' is distinct from 'false' or r->>'partner_confirmed' is distinct from 'false' or r->'pair_key' is not distinct from k then raise exception 'old confirmations reused %',r; end if;
 begin perform public.cf_set_management_confirmation(d,3,k); raise exception 'old report accepted'; exception when serialization_failure then null; end;
 perform public.cf_set_management_share(d,2,null,null);
 if public.cf_management_confirmation_preview(d)->>'scores' is not null then raise exception 'withdrawn scores leaked'; end if;
 perform public.cf_set_management_share(d,3,2,'00000000-0000-4000-8000-000000000002');
 r:=public.cf_management_confirmation_preview(d);
 if r->>'both_confirmed' is distinct from 'false' then raise exception 'regrant reused confirmation'; end if;
 begin perform public.cf_management_confirmation_preview(d-1); raise exception 'invalid date'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true);
do $$ begin
 begin perform public.cf_management_confirmation_preview(date '2026-12-02'); raise exception 'unbound read'; exception when insufficient_privilege then null; end;
 begin perform public.cf_set_management_confirmation(date '2026-12-02',0,null); raise exception 'unbound write'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.cf_management_confirmation_preview(date '2026-12-02'); raise exception 'anonymous read'; exception when insufficient_privilege then null; end;
 begin perform public.cf_set_management_confirmation(date '2026-12-02',0,null); raise exception 'anonymous write'; exception when insufficient_privilege then null; end;
end $$;
rollback;
