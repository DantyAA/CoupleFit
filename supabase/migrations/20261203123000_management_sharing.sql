-- Explicit, per-day and per-revision sharing of the V1 self-reported score.
-- Does not share answers, measurements, health status, or determine a winner.
begin;
create table public.cf_management_shares (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  day date not null check(day between date '2026-12-02' and date '2026-12-29'),
  consent_version integer not null check(consent_version>0),
  -- Retain the recipient identifier and consent version even if the partner is unbound.
  -- Authorization always joins the currently bound partner; no grant transfers to another account.
  recipient_id uuid,
  evidence_revision integer check(evidence_revision>0),
  primary key(user_id,day),
  check((recipient_id is null)=(evidence_revision is null)),
  check(recipient_id is distinct from user_id)
);
alter table public.cf_management_shares enable row level security;
-- Access only through purpose-limited RPCs; no direct table reads or writes.
revoke all on public.cf_management_shares from public,anon,authenticated;

create function public.cf_management_share_preview(p_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); member_role text; partner uuid; s public.cf_management_shares%rowtype;
  own_rev integer; partner_rev integer; partner_score numeric; own_active boolean:=false;
begin
  select role into member_role from public.cf_members where user_id=u;
  if member_role is null or member_role not in ('男方','女方') then
    raise exception 'member required' using errcode='42501';
  end if;
  if p_day is null or p_day not between date '2026-12-02' and date '2026-12-29'
    or p_day>(statement_timestamp() at time zone 'UTC')::date then
    raise exception 'invalid sharing date' using errcode='22023';
  end if;
  select user_id into partner from public.cf_members where role=case member_role when '男方' then '女方' else '男方' end;
  select * into s from public.cf_management_shares where user_id=u and day=p_day;
  select revision into own_rev from public.cf_management_evidence where user_id=u and day=p_day;
  own_active:=coalesce(s.recipient_id=partner and s.evidence_revision=own_rev,false);
  -- Do not expose an unshared record's existence, revision, or partial answers.
  select e.revision,(public.cf_management_report(e.answers)->>'score')::numeric
    into partner_rev,partner_score
    from public.cf_management_shares g join public.cf_management_evidence e
      on e.user_id=g.user_id and e.day=g.day and e.revision=g.evidence_revision
    where g.user_id=partner and g.recipient_id=u and g.day=p_day;
  return jsonb_build_object('day',p_day,'consent_version',coalesce(s.consent_version,0),
    'partner_available',partner is not null,'partner_id',partner,'own_shared_revision',case when own_active then own_rev else null end,
    'partner_score',case when partner_score is null then null else
      jsonb_build_object('rule',1,'revision',partner_rev,'score',partner_score) end);
end $$;

create function public.cf_set_management_share(p_day date,p_consent_version integer,p_evidence_revision integer,p_recipient uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); member_role text; partner uuid;
  s public.cf_management_shares%rowtype; e public.cf_management_evidence%rowtype;
  desired_recipient uuid;
begin
  -- Validate member identity and day before processing either grant or revocation.
  perform public.cf_management_share_preview(p_day);
  if p_consent_version is null or p_consent_version<0 or (p_evidence_revision is not null and p_evidence_revision<1)
    or ((p_evidence_revision is null) <> (p_recipient is null)) then
    raise exception 'invalid sharing version' using errcode='22023';
  end if;
  select * into s from public.cf_management_shares where user_id=u and day=p_day;
  if p_evidence_revision is not null then
    select role into member_role from public.cf_members where user_id=u;
    select user_id into partner from public.cf_members where role=case member_role when '男方' then '女方' else '男方' end;
    if partner is null or partner is distinct from p_recipient then
      raise exception 'partner binding changed' using errcode='40001';
    end if;
    select * into e from public.cf_management_evidence where user_id=u and day=p_day;
    if e.revision is distinct from p_evidence_revision then
      raise exception 'management version changed' using errcode='40001';
    end if;
    if public.cf_management_report(e.answers)->>'score' is null then
      raise exception 'complete score required' using errcode='22023';
    end if;
    desired_recipient:=partner;
  end if;
  if s.consent_version is not null and s.recipient_id is not distinct from desired_recipient and s.evidence_revision is not distinct from p_evidence_revision then
    return public.cf_management_share_preview(p_day);
  end if;
  if coalesce(s.consent_version,0)<>p_consent_version then
    raise exception 'sharing version changed' using errcode='40001';
  end if;
  insert into public.cf_management_shares as old(user_id,day,consent_version,recipient_id,evidence_revision)
    values(u,p_day,1,desired_recipient,p_evidence_revision)
    on conflict(user_id,day) do update set consent_version=old.consent_version+1,
      recipient_id=excluded.recipient_id,evidence_revision=excluded.evidence_revision;
  return public.cf_management_share_preview(p_day);
end $$;
revoke all on function public.cf_management_share_preview(date),public.cf_set_management_share(date,integer,integer,uuid) from public,anon,authenticated;
grant execute on function public.cf_management_share_preview(date),public.cf_set_management_share(date,integer,integer,uuid) to authenticated;
commit;
