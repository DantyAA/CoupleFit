\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare r jsonb; d date:=date '2026-12-02'; a jsonb:='{"nutrition":"met","activity":"met","sleep":"partial","adaptation":"met"}'; wallet jsonb;
begin
 wallet:=public.cf_game_wallet();
 r:=public.cf_management_preview(d);
 if r->>'revision' is distinct from '0' or r#>>'{report,coverage}' is distinct from '0' or r#>'{report,score}' is distinct from 'null'::jsonb then raise exception 'empty preview %',r; end if;
 if exists(select 1 from public.cf_management_evidence) then raise exception 'preview wrote evidence'; end if;
 r:=public.cf_save_management_evidence(d,0,a);
 if r->>'revision' is distinct from '1' or (r#>>'{report,score}')::numeric is distinct from 87.5 or r#>>'{report,coverage}' is distinct from '100' then raise exception 'first save %',r; end if;
 r:=public.cf_save_management_evidence(d,0,a);
 if r->>'revision' is distinct from '1' then raise exception 'replay %',r; end if;
 begin perform public.cf_save_management_evidence(d,0,'{}'); raise exception 'stale overwrite'; exception when serialization_failure then null; end;
 r:=public.cf_save_management_evidence(d,1,'{"adaptation":"review","activity":"met"}');
 if r->>'revision' is distinct from '2' or r#>>'{report,coverage}' is distinct from '30' or r#>'{report,score}' is distinct from 'null'::jsonb or r#>>'{report,needs_review}' is distinct from 'true' then raise exception 'review %',r; end if;
 if public.cf_management_preview(d) is distinct from r then raise exception 'preview mismatch'; end if;
 r:=public.cf_save_management_evidence(d,2,'{"nutrition":"notMet","activity":"notMet","sleep":"notMet","adaptation":"notMet"}');
 if (r#>>'{report,score}')::numeric is distinct from 0 then raise exception 'explicit zero %',r; end if;
 begin perform public.cf_save_management_evidence(d,3,'{"score":100}'); raise exception 'client score accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_save_management_evidence(d,3,'{"nutrition":null}'); raise exception 'null state accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_save_management_evidence(d,3,'{"activity":"overexercise"}'); raise exception 'unsupported state accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_save_management_evidence(d,3,'[]'); raise exception 'array accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_save_management_evidence(d-1,0,'{}'); raise exception 'prestart accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_save_management_evidence((statement_timestamp() at time zone 'UTC')::date+1,0,'{}'); raise exception 'future accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_save_management_evidence(d,-1,'{}'); raise exception 'negative revision accepted'; exception when invalid_parameter_value then null; end;
 begin update public.cf_management_evidence set revision=99; raise exception 'direct update allowed'; exception when insufficient_privilege then null; end;
 begin delete from public.cf_management_evidence; raise exception 'direct delete allowed'; exception when insufficient_privilege then null; end;
 if public.cf_management_preview(d)->>'revision' is distinct from '3' or public.cf_game_wallet() is distinct from wallet then raise exception 'failed write or evidence changed game resources'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
begin
 if exists(select 1 from public.cf_management_evidence) or public.cf_management_preview(date '2026-12-02')->>'revision' is distinct from '0' then raise exception 'cross member leak'; end if;
 perform public.cf_save_management_evidence(date '2026-12-02',0,'{"sleep":"met"}');
 if (select count(*) from public.cf_management_evidence)<>1 then raise exception 'cross member visibility'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true);
do $$ begin
 begin perform public.cf_management_preview(date '2026-12-02'); raise exception 'unbound preview'; exception when insufficient_privilege then null; end;
 begin perform public.cf_save_management_evidence(date '2026-12-02',0,'{}'); raise exception 'unbound save'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.cf_management_preview(date '2026-12-02'); raise exception 'anonymous preview'; exception when insufficient_privilege then null; end;
 begin perform public.cf_save_management_evidence(date '2026-12-02',0,'{}'); raise exception 'anonymous save'; exception when insufficient_privilege then null; end;
end $$;
rollback;
