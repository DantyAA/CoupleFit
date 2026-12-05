-- Preserve each known server-confirmed stage review without changing reward accounting.
-- Existing latest reviews are the only historical evidence available at migration time.
begin;
create table public.cf_stage_review_versions (
  user_id uuid not null,
  stage_start date not null,
  revision integer not null check(revision>0),
  action text not null check(action in ('continue','adjust','recover','consult')),
  report jsonb not null,
  reviewed_at timestamptz not null,
  awarded_at timestamptz,
  primary key(user_id,stage_start,revision),
  foreign key(user_id,stage_start) references public.cf_stage_reviews(user_id,stage_start) on delete cascade
);
alter table public.cf_stage_review_versions enable row level security;
revoke all on public.cf_stage_review_versions from public,anon,authenticated;
grant select on public.cf_stage_review_versions to authenticated;
create policy cf_stage_review_versions_own on public.cf_stage_review_versions
  for select to authenticated using(user_id=(select auth.uid()));

-- Seed exactly the last known revision; do not invent missing earlier versions.
insert into public.cf_stage_review_versions(user_id,stage_start,revision,action,report,reviewed_at,awarded_at)
select user_id,stage_start,revision,action,report,reviewed_at,awarded_at from public.cf_stage_reviews;

create function public.cf_archive_stage_review() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' then
    if (new.user_id,new.stage_start) is distinct from (old.user_id,old.stage_start) then
      raise exception 'stage review identity changed' using errcode='22023';
    end if;
    if new is not distinct from old then return new; end if;
    if new.revision<>old.revision+1 then
      raise exception 'stage review revision must advance' using errcode='22023';
    end if;
    if old.awarded_at is not null and new.awarded_at is distinct from old.awarded_at then
      raise exception 'stage reward cannot be revoked' using errcode='22023';
    end if;
  end if;
  insert into public.cf_stage_review_versions(user_id,stage_start,revision,action,report,reviewed_at,awarded_at)
    values(new.user_id,new.stage_start,new.revision,new.action,new.report,new.reviewed_at,new.awarded_at);
  return new;
end $$;
revoke all on function public.cf_archive_stage_review() from public,anon,authenticated;
create trigger cf_stage_review_archive after insert or update on public.cf_stage_reviews
  for each row execute function public.cf_archive_stage_review();

-- A read-only member-scoped history, independent of the current recomputed report.
-- A missing pre-migration revision is explicitly reported, not reconstructed.
create function public.cf_stage_review_history(p_start date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); latest integer; earliest integer; n bigint; versions jsonb;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  if p_start is null or p_start<date '2026-12-02' or (p_start-date '2026-12-02')%14<>0 then
    raise exception 'aligned stage required' using errcode='22023';
  end if;
  select revision into latest from public.cf_stage_reviews where user_id=u and stage_start=p_start;
  select min(v.revision),count(*),coalesce(jsonb_agg(jsonb_build_object(
    'revision',v.revision,'action',v.action,'report',v.report,'reviewed_at',v.reviewed_at,
    'awarded',v.awarded_at is not null) order by v.revision),'[]'::jsonb)
    into earliest,n,versions from public.cf_stage_review_versions v where v.user_id=u and v.stage_start=p_start;
  return jsonb_build_object('stage_start',p_start,'latest_revision',coalesce(latest,0),
    'earliest_revision',earliest,'history_complete',case when latest is null then n=0
      else coalesce(earliest=1 and n=latest,false) end,'versions',versions);
end $$;
revoke all on function public.cf_stage_review_history(date) from public,anon,authenticated;
grant execute on function public.cf_stage_review_history(date) to authenticated;
commit;
