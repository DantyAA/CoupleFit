-- Self-reported health-management evidence V1. Not a clinical score, race result,
-- resource event or settlement. No legacy data import and no production rollout.
begin;
create function public.cf_management_report(p_answers jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb; w integer; pts numeric; covered integer:=0; total numeric:=0;
  review boolean:=false; parts jsonb:='{}'::jsonb;
begin
  if p_answers is null or jsonb_typeof(p_answers)<>'object' then
    raise exception 'invalid management answers' using errcode='22023';
  end if;
  for k,v in select key,value from jsonb_each(p_answers) loop
    if k not in ('nutrition','activity','sleep','adaptation')
      or jsonb_typeof(v)<>'string'
      or (v#>>'{}') not in ('met','partial','notMet','review') then
      raise exception 'invalid management answer' using errcode='22023';
    end if;
  end loop;
  for k,w in select * from (values ('nutrition',30),('activity',30),('sleep',25),('adaptation',15)) as rubric(key,weight) loop
    pts:=case p_answers->>k when 'met' then w when 'partial' then w::numeric/2 when 'notMet' then 0 else null end;
    if pts is not null then covered:=covered+w; total:=total+pts; end if;
    review:=review or coalesce(p_answers->>k='review',false);
    parts:=parts || jsonb_build_object(k,jsonb_build_object('weight',w,'state',p_answers->>k,'points',pts));
  end loop;
  return jsonb_build_object('rule',1,'coverage',covered,'score',case when covered=100 then total else null end,'needs_review',review,'parts',parts);
end $$;
revoke all on function public.cf_management_report(jsonb) from public,anon,authenticated;

create table public.cf_management_evidence (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  day date not null check(day>=date '2026-12-02'),
  rule integer not null default 1 check(rule=1),
  answers jsonb not null check(jsonb_typeof(answers)='object'),
  revision integer not null check(revision>0),
  updated_at timestamptz not null default now(),
  primary key(user_id,day)
);
alter table public.cf_management_evidence enable row level security;
revoke all on public.cf_management_evidence from public,anon,authenticated;
grant select on public.cf_management_evidence to authenticated;
create policy cf_management_own on public.cf_management_evidence for select to authenticated using(user_id=(select auth.uid()));

create function public.cf_management_preview(p_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); e public.cf_management_evidence%rowtype; a jsonb;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  if p_day is null or p_day<date '2026-12-02' or p_day>(statement_timestamp() at time zone 'UTC')::date then
    raise exception 'invalid management date' using errcode='22023';
  end if;
  select * into e from public.cf_management_evidence where user_id=u and day=p_day;
  a:=coalesce(e.answers,'{}'::jsonb);
  return jsonb_build_object('day',p_day,'revision',coalesce(e.revision,0),'answers',a,'report',public.cf_management_report(a));
end $$;
create function public.cf_save_management_evidence(p_day date,p_revision integer,p_answers jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); e public.cf_management_evidence%rowtype; report jsonb;
begin
  if p_day is null or p_day<date '2026-12-02' or p_day>(statement_timestamp() at time zone 'UTC')::date
    or p_revision is null or p_revision<0 then
    raise exception 'invalid management date or revision' using errcode='22023';
  end if;
  report:=public.cf_management_report(p_answers);
  select * into e from public.cf_management_evidence where user_id=u and day=p_day;
  if e.revision is not null and e.answers=p_answers then
    return jsonb_build_object('day',p_day,'revision',e.revision,'answers',e.answers,'report',report);
  end if;
  if coalesce(e.revision,0)<>p_revision then
    raise exception 'management version changed' using errcode='40001';
  end if;
  insert into public.cf_management_evidence as existing(user_id,day,answers,revision)
    values(u,p_day,p_answers,1)
    on conflict(user_id,day) do update set answers=excluded.answers,revision=existing.revision+1,updated_at=now()
    returning * into e;
  return jsonb_build_object('day',p_day,'revision',e.revision,'answers',e.answers,'report',report);
end $$;
revoke all on function public.cf_management_preview(date),public.cf_save_management_evidence(date,integer,jsonb) from public,anon,authenticated;
grant execute on function public.cf_management_preview(date),public.cf_save_management_evidence(date,integer,jsonb) to authenticated;
commit;
