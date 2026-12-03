\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare d date:=(statement_timestamp() at time zone 'UTC')::date; r jsonb; before_wallet jsonb; a text;
begin
  perform public.cf_adopt_game_pet('1f430');
  perform public.cf_adopt_game_pet('1f431');
  before_wallet:=public.cf_game_snapshot();
  r:=public.cf_pet_companionship('1f430');
  if r->'memories' is distinct from '{}'::jsonb or r->'favorite' is distinct from 'null'::jsonb
     or r->>'favorite_revision' is distinct from '0' then raise exception 'initial memory %',r; end if;
  foreach a in array array['feed','play','pat','hug','bath','care'] loop
    r:=public.cf_record_pet_memory('1f430',a,d);
    if r->'memories'->a->>'first' is distinct from d::text or r->'memories'->a->>'last' is distinct from d::text
      then raise exception 'memory not saved %',r; end if;
    if public.cf_record_pet_memory('1f430',a,d) is distinct from r then raise exception 'memory replay changed'; end if;
  end loop;
  if (select count(*) from public.cf_pet_memories)<>6 then raise exception 'duplicate rows'; end if;
  r:=public.cf_set_pet_favorite('1f430','hug',0);
  if r->>'favorite' is distinct from 'hug' or r->>'favorite_revision' is distinct from '1' then raise exception 'favorite'; end if;
  if public.cf_set_pet_favorite('1f430','hug',0) is distinct from r then raise exception 'favorite replay'; end if;
  begin perform public.cf_set_pet_favorite('1f430','play',0); raise exception 'stale favorite accepted';
  exception when serialization_failure then null; end;
  r:=public.cf_set_pet_favorite('1f430',null,1);
  if r->'favorite' is distinct from 'null'::jsonb or r->>'favorite_revision' is distinct from '2' then raise exception 'clear'; end if;
  begin perform public.cf_set_pet_favorite('1f430','hug',1); raise exception 'stale restore accepted';
  exception when serialization_failure then null; end;
  if public.cf_pet_companionship('1f431')->'memories' is distinct from '{}'::jsonb
     or public.cf_pet_companionship('1f431')->'favorite' is distinct from 'null'::jsonb then raise exception 'pet isolation'; end if;
  begin perform public.cf_record_pet_memory('1f430','feed',d-1); raise exception 'past day accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_record_pet_memory('1f430','feed',d+1); raise exception 'future accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_record_pet_memory('1f430','reward',d); raise exception 'bad action accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_set_pet_favorite('1f430','feed',2); raise exception 'bad favorite accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_record_pet_memory('1f436','hug',d); raise exception 'unowned pet accepted';
  exception when insufficient_privilege then null; end;
  begin update public.cf_game_pets set favorite_action='play'; raise exception 'direct favorite write';
  exception when insufficient_privilege then null; end;
  begin update public.cf_pet_memories set last_day=d+1; raise exception 'direct memory write';
  exception when insufficient_privilege then null; end;
  if public.cf_game_snapshot() is distinct from before_wallet then raise exception 'companion changed wallet or growth'; end if;
end $$;
reset role;
-- Simulate an older saved memory without changing health data.
update public.cf_pet_memories set first_day=first_day-3,last_day=last_day-1 where action='hug';
set local role authenticated;
do $$
declare d date:=(statement_timestamp() at time zone 'UTC')::date; r jsonb;
begin
  r:=public.cf_record_pet_memory('1f430','hug',d);
  if r#>>'{memories,hug,first}' is distinct from (d-3)::text or r#>>'{memories,hug,last}' is distinct from d::text then
    raise exception 'historical memory lost %',r; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
  if (select count(*) from public.cf_pet_memories)<>0 then raise exception 'cross member memory leak'; end if;
  begin perform public.cf_pet_companionship('1f430'); raise exception 'cross member read';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_record_pet_memory('1f430','hug',(now() at time zone 'UTC')::date); raise exception 'cross member write';
  exception when insufficient_privilege then null; end;
  perform public.cf_adopt_game_pet('1f430');
  if public.cf_pet_companionship('1f430')->'memories' is distinct from '{}'::jsonb then raise exception 'same species leak'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_set_pet_favorite('1f430','hug',0); raise exception 'unbound write';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_pet_companionship('1f430'); raise exception 'anonymous read';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
