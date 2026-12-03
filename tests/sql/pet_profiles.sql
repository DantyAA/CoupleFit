\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare r jsonb; d date:=(now() at time zone 'UTC')::date;
begin
  r:=public.cf_game_snapshot();
  if r->>'schema_version'<>'1' or r->'pets'<>'[]'::jsonb or r->>'coins'<>'0' or r->'daily_credits' is distinct from '[]'::jsonb or r->>'care_available' is distinct from '0' then raise exception 'empty snapshot %',r; end if;
  perform public.cf_adopt_game_pet('1f430');
  perform public.cf_adopt_game_pet('1f431');
  r:=public.cf_rename_game_pet('1f430','  小兔  ',0);
  if r->>'display_name'<>'小兔' or r->>'profile_revision'<>'1' then raise exception 'rename %',r; end if;
  r:=public.cf_rename_game_pet('1f430','小兔',0);
  if r->>'profile_revision'<>'1' then raise exception 'rename replay'; end if;
  begin perform public.cf_rename_game_pet('1f430','冲突',0); raise exception 'stale edit accepted';
  exception when serialization_failure then null; end;
  begin perform public.cf_rename_game_pet('1f431',repeat('a',25),0); raise exception 'long name accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_rename_game_pet('1f431',E'bad\nname',0); raise exception 'control name accepted';
  exception when invalid_parameter_value then null; end;
  perform public.cf_claim_pet_credit('rest','1f430',d);
  r:=public.cf_game_snapshot();
  if r->>'coins'<>'1' or r#>>'{pets,0,xp}'<>'2' or r#>>'{pets,0,level}'<>'1'
    or r#>>'{pets,0,life_stage}'<>'young' or r#>>'{pets,1,xp}'<>'0'
    or r#>>'{pets,1,profile_revision}'<>'0' then raise exception 'independent snapshot %',r; end if;
  if r->'daily_credits' is distinct from '[{"slot":"activity","kind":"rest","species":"1f430"}]'::jsonb then raise exception 'daily status %',r; end if;
  perform public.cf_claim_daily_credit('meal');
  r:=public.cf_game_snapshot();
  if r->'daily_credits' is distinct from '[{"slot":"activity","kind":"rest","species":"1f430"},{"slot":"meal","kind":"meal","species":null}]'::jsonb then raise exception 'unassigned status %',r; end if;
  begin update public.cf_game_pets set display_name='forged'; raise exception 'direct write';
  exception when insufficient_privilege then null; end;
end $$;
-- Synthetic historical earned credits; only the fixture owner may seed.
reset role;
insert into public.cf_daily_credits(user_id,day,kind)
select '00000000-0000-4000-8000-000000000001'::uuid,(now() at time zone 'UTC')::date-i,'measurement'
from generate_series(1,18) i;
insert into public.cf_pet_credit_assignments(user_id,day,slot,species)
select user_id,day,slot,'1f430' from public.cf_daily_credits where kind='measurement';
set local role authenticated;
do $$
declare r jsonb;
begin
  r:=public.cf_game_snapshot();
  if r#>>'{pets,0,xp}'<>'92' or r#>>'{pets,0,level}'<>'4' or r#>>'{pets,0,life_stage}'<>'mature'
    or not ((r#>'{pets,0,skills}') ? 'travel') or not ((r#>'{pets,0,skills}') ? 'story_collection')
    or r#>>'{pets,1,life_stage}'<>'young' then raise exception 'growth isolation %',r; end if;
  -- Repeated reads and profile edits cannot mint resources or XP.
  perform public.cf_rename_game_pet('1f430','新名字',1);
  if public.cf_game_snapshot()->>'coins'<>'20' or public.cf_game_snapshot()#>>'{pets,0,xp}'<>'92' then raise exception 'profile minted reward'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
  if public.cf_game_snapshot()->'pets'<>'[]'::jsonb or public.cf_game_snapshot()->>'coins'<>'0' or public.cf_game_snapshot()->'daily_credits' is distinct from '[]'::jsonb then raise exception 'cross member leak'; end if;
  begin perform public.cf_rename_game_pet('1f430',' чужой ',0); raise exception 'cross member rename';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_game_snapshot(); raise exception 'unbound snapshot';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_game_snapshot(); raise exception 'anonymous snapshot';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
