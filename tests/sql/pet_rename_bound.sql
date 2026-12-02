\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare r jsonb;
begin
 perform public.cf_adopt_game_pet('1f431');
 begin perform public.cf_rename_game_pet_bound('00000000-0000-4000-8000-000000000002','1f431','错误账号',0);raise exception 'wrong actor accepted';
 exception when insufficient_privilege then null; end;
 r:=public.cf_rename_game_pet_bound('00000000-0000-4000-8000-000000000001','1f431','团团',0);
 if r->>'actor_id'<>'00000000-0000-4000-8000-000000000001' or r#>>'{pet,display_name}'<>'团团' or r#>>'{pet,profile_revision}'<>'1' then raise exception 'invalid rename result'; end if;
 begin perform public.cf_rename_game_pet_bound('00000000-0000-4000-8000-000000000001','1f431','旧设备',0);raise exception 'stale edit accepted';
 exception when serialization_failure then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.cf_rename_game_pet_bound('00000000-0000-4000-8000-000000000001','1f431','匿名',1);raise exception 'anonymous accepted';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
