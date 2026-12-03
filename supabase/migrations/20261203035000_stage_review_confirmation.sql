-- Review only the report the member actually saw; preserve awarded tokens forever.
-- Additive migration: historical reports and balances are not rewritten.
begin;
alter table public.cf_stage_reviews add column revision integer not null default 1 check(revision>0);

-- Legacy write APIs lack optimistic concurrency checks. No current web client uses them.
revoke all on function public.cf_save_stage_goal(text,integer),public.cf_review_stage(date,text) from public,anon,authenticated;

create function public.cf_stage_preview_at(p_start date,p_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); a public.cf_stage_reviews%rowtype; report jsonb;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  report:=public.cf_stage_assess(u,p_start,p_day);
  select * into a from public.cf_stage_reviews where user_id=u and stage_start=p_start;
  return jsonb_build_object('report',report,'revision',coalesce(a.revision,0),
    'action',a.action,'awarded',a.awarded_at is not null);
end $$;

create function public.cf_stage_confirm_at(p_start date,p_action text,p_revision integer,p_report jsonb,p_day date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); report jsonb; a public.cf_stage_reviews%rowtype;
  eligible boolean; was_awarded boolean;
begin
  if p_action is null or p_action not in ('continue','adjust','recover','consult')
    or p_revision is null or p_revision<0 or p_report is null then
    raise exception 'invalid review confirmation' using errcode='22023';
  end if;
  -- Materialize the server report once, then store precisely that report.
  report:=public.cf_stage_assess(u,p_start,p_day);
  if report is distinct from p_report then raise exception 'stage report changed' using errcode='40001'; end if;
  select * into a from public.cf_stage_reviews where user_id=u and stage_start=p_start;
  -- An identical confirmed result is a safe retry, not another award or revision.
  if a.revision is not null and a.action=p_action and a.report=report then
    return jsonb_build_object('review',to_jsonb(a),'new_tokens',0);
  end if;
  if coalesce(a.revision,0)<>p_revision then raise exception 'review version changed' using errcode='40001'; end if;
  was_awarded:=a.awarded_at is not null;
  eligible:=(report->>'met')::boolean or (p_action='recover' and (report->>'rest_days')::integer>0);
  insert into public.cf_stage_reviews as existing(user_id,stage_start,action,report,awarded_at,revision)
    values(u,p_start,p_action,report,case when eligible then now() end,1)
    on conflict(user_id,stage_start) do update set action=excluded.action,report=excluded.report,
      reviewed_at=now(),awarded_at=coalesce(existing.awarded_at,excluded.awarded_at),
      revision=existing.revision+1
    returning * into a;
  return jsonb_build_object('review',to_jsonb(a),'new_tokens',case when eligible and not was_awarded then 1 else 0 end);
end $$;

create function public.cf_stage_review_preview(p_start date) returns jsonb
language sql stable security definer set search_path='' as $$
  select public.cf_stage_preview_at(p_start,(statement_timestamp() at time zone 'UTC')::date)
$$;
create function public.cf_confirm_stage_review(p_start date,p_action text,p_revision integer,p_report jsonb) returns jsonb
language sql security definer set search_path='' as $$
  select public.cf_stage_confirm_at(p_start,p_action,p_revision,p_report,(statement_timestamp() at time zone 'UTC')::date)
$$;
revoke all on function public.cf_stage_preview_at(date,date),public.cf_stage_confirm_at(date,text,integer,jsonb,date),
  public.cf_stage_review_preview(date),public.cf_confirm_stage_review(date,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.cf_stage_review_preview(date),public.cf_confirm_stage_review(date,text,integer,jsonb) to authenticated;
commit;
