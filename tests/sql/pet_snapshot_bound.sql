\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare result jsonb;
begin
  result:=public.cf_game_snapshot_bound('00000000-0000-4000-8000-000000000001');
  if result->>'actor_id'<>'00000000-0000-4000-8000-000000000001' or result#>>'{snapshot,schema_version}'<>'1' then
    raise exception 'bound snapshot identity mismatch';
  end if;
  begin perform public.cf_game_snapshot_bound('00000000-0000-4000-8000-000000000002');raise exception 'wrong actor accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_game_snapshot_bound(null);raise exception 'null actor accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_game_snapshot_bound('00000000-0000-4000-8000-000000000003');raise exception 'nonmember accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_game_snapshot_bound('00000000-0000-4000-8000-000000000001');raise exception 'anonymous accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
