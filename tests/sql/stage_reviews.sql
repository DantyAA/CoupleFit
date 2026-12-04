\set ON_ERROR_STOP on
begin;
-- Fixed dates and synthetic identities: exercise private server clock seams as database owner.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare r jsonb; s date:=date '2026-12-02'; u uuid:=auth.uid();
begin
  r:=public.cf_stage_save_goal_at('observe',7,s);
  if r->>'version'<>'1' then raise exception 'first goal'; end if;
  r:=public.cf_stage_save_goal_at('observe',7,s+1);
  if r->>'version'<>'1' then raise exception 'duplicate revision'; end if;
  r:=public.cf_stage_save_goal_at('maintain',8,s+13);
  if r->>'version'<>'2' then raise exception 'updated goal'; end if;
  r:=public.cf_stage_save_goal_at('recover',3,s+14);
  if r->>'stage_start'<>(s+14)::text or r->>'version'<>'1' then raise exception 'new stage'; end if;
  begin perform public.cf_stage_assess(u,s,s+13); raise exception 'early review';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_stage_assess(u,s+1,s+20); raise exception 'unaligned stage';
  exception when invalid_parameter_value then null; end;
  insert into public.cf_records(user_id,day,weight,fat,muscle,water,sleep)
    select u,s+i,150,case when i=2 then 70 when i<7 then 25 else 24.5 end,50,55,8
      from unnest(array[0,1,2,7,8,9]) i;
  insert into public.cf_daily_credits(user_id,day,kind)
    select u,s+i,'rest' from generate_series(0,6) i;
  r:=public.cf_stage_assess(u,s,s+14);
  if r->>'goal_version'<>'2' or r->>'care_days'<>'7' or r->>'met'<>'false' or r->>'trend_available'<>'false' or r#>>'{joint,inconsistent}' is distinct from '1' or r#>>'{joint,prior_n}' is distinct from '2'
    or (r#>>'{metrics,fat,delta}')::numeric<>-0.5 or (r#>>'{metrics,muscle,delta}')::numeric<>0 then
    raise exception 'assessment %',r;
  end if;
  r:=public.cf_stage_review_at(s,'continue',s+14);
  if r->>'new_tokens'<>'0' then raise exception 'below goal'; end if;
  r:=public.cf_stage_review_at(s,'recover',s+14);
  if r->>'new_tokens'<>'1' then raise exception 'recovery reward'; end if;
  r:=public.cf_stage_review_at(s,'continue',s+15);
  if r->>'new_tokens'<>'0' or r#>>'{review,awarded_at}' is null then raise exception 'permanent award'; end if;
  update public.cf_records set period=true where user_id=u and day=s+1;
  r:=public.cf_stage_assess(u,s,s+15);
  if r->>'trend_available'<>'false' or r->>'special_days'<>'1' or r#>>'{metrics,fat,delta}' is not null then
    raise exception 'noisy data %',r; end if;
  if public.cf_care_wallet()->>'tokens'<>'1' then raise exception 'unified balance'; end if;
  perform public.cf_adopt_game_pet('1f430');
  perform public.cf_redeem_care_keepsake('1f430');
  if public.cf_care_wallet()->>'tokens'<>'0' then raise exception 'stage token consumption'; end if;
end $$;
set local role authenticated;
do $$ begin
  begin perform public.cf_stage_review_at(date '2026-12-02','recover',date '2027-01-01'); raise exception 'client clock spoof';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_stage_assess(auth.uid(),date '2026-12-02',date '2027-01-01'); raise exception 'private assessment';
  exception when insufficient_privilege then null; end;
  begin insert into public.cf_stage_goals values(auth.uid(),date '2026-12-02',99,'recover',1,now()); raise exception 'direct goal';
  exception when insufficient_privilege then null; end;
  begin update public.cf_stage_reviews set awarded_at=now(); raise exception 'direct award';
  exception when insufficient_privilege then null; end;
  begin perform public.cf_save_current_stage_goal(current_date,0,'observe',15); raise exception 'invalid goal';
  exception when invalid_parameter_value then null; end;
  begin perform public.cf_confirm_stage_review(date '2099-01-01','recover',0,'{}'); raise exception 'future review';
  exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
  if (select count(*) from public.cf_stage_goals)<>0 or (select count(*) from public.cf_stage_reviews)<>0
    or public.cf_care_wallet()->>'earned'<>'0' then raise exception 'cross member leak'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.cf_save_current_stage_goal(current_date,0,'observe',7); raise exception 'unbound goal'; exception when insufficient_privilege then null; end;
  begin perform public.cf_stage_report(date '2026-12-02'); raise exception 'unbound report'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.cf_confirm_stage_review(date '2026-12-02','recover',0,'{}'); raise exception 'anon review'; exception when insufficient_privilege then null; end;
end $$;
rollback;
