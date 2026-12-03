\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=date '2026-12-02'; r jsonb; wallet jsonb;
begin
 wallet:=public.cf_game_wallet();
 r:=public.cf_management_share_preview(d);
 if r->>'consent_version' is distinct from '0' or r->>'partner_score' is not null or r->>'own_shared_revision' is not null then raise exception 'default share %',r; end if;
 perform public.cf_save_management_evidence(d,0,'{"nutrition":"met"}');
 begin perform public.cf_set_management_share(d,0,1,'00000000-0000-4000-8000-000000000002'); raise exception 'partial score shared'; exception when invalid_parameter_value then null; end;
 perform public.cf_save_management_evidence(d,1,'{"nutrition":"met","activity":"met","sleep":"partial","adaptation":"met"}');
 begin perform public.cf_set_management_share(d,0,1,'00000000-0000-4000-8000-000000000002'); raise exception 'stale evidence shared'; exception when serialization_failure then null; end;
 begin perform public.cf_set_management_share(d,0,2,'00000000-0000-4000-8000-000000000099'); raise exception 'wrong recipient accepted'; exception when serialization_failure then null; end;
 r:=public.cf_set_management_share(d,0,2,'00000000-0000-4000-8000-000000000002');
 if r->>'consent_version' is distinct from '1' or r->>'own_shared_revision' is distinct from '2' then raise exception 'grant %',r; end if;
 if public.cf_set_management_share(d,0,2,'00000000-0000-4000-8000-000000000002') is distinct from r then raise exception 'replay changed grant'; end if;
 begin perform * from public.cf_management_shares; raise exception 'direct read allowed'; exception when insufficient_privilege then null; end;
 begin update public.cf_management_shares set consent_version=9; raise exception 'direct write allowed'; exception when insufficient_privilege then null; end;
 if public.cf_game_wallet() is distinct from wallet then raise exception 'sharing changed game wallet'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare r jsonb; d date:=date '2026-12-02';
begin
 r:=public.cf_management_share_preview(d);
 if r->>'own_shared_revision' is not null or r#>>'{partner_score,revision}' is distinct from '2' or (r#>>'{partner_score,score}')::numeric is distinct from 87.5 or r->'partner_score' ? 'answers' then raise exception 'recipient summary %',r; end if;
 if public.cf_management_share_preview(d+1)->>'partner_score' is not null then raise exception 'wrong day leak'; end if;
 perform public.cf_save_management_evidence(d,0,'{"nutrition":"met","activity":"met","sleep":"met","adaptation":"met"}');
 r:=public.cf_set_management_share(d,0,null,null);
 if r->>'consent_version' is distinct from '1' then raise exception 'initial revoke did not create version'; end if;
 begin perform public.cf_set_management_share(d,0,1,'00000000-0000-4000-8000-000000000001'); raise exception 'delayed first grant accepted'; exception when serialization_failure then null; end;
 if exists(select 1 from public.cf_management_evidence where user_id<>'00000000-0000-4000-8000-000000000002'::uuid) then raise exception 'raw evidence leaked'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=date '2026-12-02'; r jsonb;
begin
 perform public.cf_save_management_evidence(d,2,'{"nutrition":"met","activity":"met","sleep":"met","adaptation":"met"}');
 r:=public.cf_management_share_preview(d);
 if r->>'own_shared_revision' is not null then raise exception 'edited score remained shared'; end if;
 r:=public.cf_set_management_share(d,1,3,'00000000-0000-4000-8000-000000000002');
 if r->>'consent_version' is distinct from '2' then raise exception 'new grant version'; end if;
 r:=public.cf_set_management_share(d,2,null,null);
 if r->>'consent_version' is distinct from '3' or r->>'own_shared_revision' is not null then raise exception 'revoke failed %',r; end if;
 begin perform public.cf_set_management_share(d,1,3,'00000000-0000-4000-8000-000000000002'); raise exception 'stale grant resurrected'; exception when serialization_failure then null; end;
 begin perform public.cf_set_management_share(d-1,0,null,null); raise exception 'prestart allowed'; exception when invalid_parameter_value then null; end;
 begin perform public.cf_management_share_preview(date '2026-12-30'); raise exception 'after race allowed'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if public.cf_management_share_preview(date '2026-12-02')->>'partner_score' is not null then raise exception 'revoked score visible'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true);
do $$ begin
 begin perform public.cf_management_share_preview(date '2026-12-02'); raise exception 'unbound read allowed'; exception when insufficient_privilege then null; end;
 begin perform public.cf_set_management_share(date '2026-12-02',0,null,null); raise exception 'unbound write allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.cf_management_share_preview(date '2026-12-02'); raise exception 'anonymous read allowed'; exception when insufficient_privilege then null; end;
 begin perform public.cf_set_management_share(date '2026-12-02',0,null,null); raise exception 'anonymous write allowed'; exception when insufficient_privilege then null; end;
end $$;
rollback;
