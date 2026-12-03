-- Mutual confirmation of the exact shared daily V1 evidence, not a winner or settlement.
-- Consent withdrawal, evidence revision or partner change invalidates the active confirmation.
begin;
create table public.cf_management_confirmations (
  user_id uuid not null references public.cf_members(user_id) on delete cascade,
  day date not null check(day between date '2026-12-02' and date '2026-12-29'),
  version integer not null check(version>0),
  pair_key jsonb check(pair_key is null or jsonb_typeof(pair_key)='object'),
  primary key(user_id,day)
);
alter table public.cf_management_confirmations enable row level security;
revoke all on public.cf_management_confirmations from public,anon,authenticated;

create function public.cf_management_confirmation_preview(p_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); share jsonb; partner uuid; k jsonb; scores jsonb;
  mine public.cf_management_confirmations%rowtype; theirs public.cf_management_confirmations%rowtype;
begin
  -- Existing preview enforces membership, roles, competition window and server date.
  share:=public.cf_management_share_preview(p_day);
  partner:=(share->>'partner_id')::uuid;
  -- Canonical ordering by account ID ensures both devices see exactly the same key.
  -- Both grants must target the currently bound counterpart and match current evidence.
  select jsonb_build_object('day',p_day,'rule',1,
      'members',jsonb_object_agg(e.user_id::text,jsonb_build_object(
        'revision',e.revision,'consent_version',g.consent_version))),
    jsonb_object_agg(e.user_id::text,(public.cf_management_report(e.answers)->>'score')::numeric)
    into k,scores
    from public.cf_management_evidence e
    join public.cf_management_shares g on g.user_id=e.user_id and g.day=e.day and g.evidence_revision=e.revision
    where e.day=p_day and ((e.user_id=u and g.recipient_id=partner)
      or (e.user_id=partner and g.recipient_id=u))
      and public.cf_management_report(e.answers)->>'score' is not null
    having count(*)=2;
  select * into mine from public.cf_management_confirmations where user_id=u and day=p_day;
  select * into theirs from public.cf_management_confirmations where user_id=partner and day=p_day;
  return jsonb_build_object('day',p_day,'version',coalesce(mine.version,0),
    'pair_key',k,'scores',scores,
    'own_confirmed',coalesce(k is not null and mine.pair_key=k,false),
    'partner_confirmed',coalesce(k is not null and theirs.pair_key=k,false),
    'both_confirmed',coalesce(k is not null and mine.pair_key=k and theirs.pair_key=k,false));
end $$;

create function public.cf_set_management_confirmation(p_day date,p_version integer,p_pair_key jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); state jsonb; mine public.cf_management_confirmations%rowtype;
begin
  if p_version is null or p_version<0 or (p_pair_key is not null and jsonb_typeof(p_pair_key)<>'object') then
    raise exception 'invalid confirmation request' using errcode='22023';
  end if;
  -- Existing evidence and grant writers lock their member row. Lock both in a fixed
  -- order before inspecting the pair so neither revision can change during confirmation.
  perform public.cf_management_share_preview(p_day);
  perform 1 from public.cf_members where role in ('男方','女方') order by user_id for update;
  state:=public.cf_management_confirmation_preview(p_day);
  if p_pair_key is not null and (state->>'pair_key' is null or state->'pair_key' is distinct from p_pair_key) then
    raise exception 'shared report changed' using errcode='40001';
  end if;
  select * into mine from public.cf_management_confirmations where user_id=u and day=p_day;
  if mine.version is not null and mine.pair_key is not distinct from p_pair_key then
    return state;
  end if;
  if coalesce(mine.version,0)<>p_version then
    raise exception 'confirmation version changed' using errcode='40001';
  end if;
  insert into public.cf_management_confirmations as old(user_id,day,version,pair_key)
    values(u,p_day,1,p_pair_key)
    on conflict(user_id,day) do update set version=old.version+1,pair_key=excluded.pair_key;
  return public.cf_management_confirmation_preview(p_day);
end $$;
revoke all on function public.cf_management_confirmation_preview(date),public.cf_set_management_confirmation(date,integer,jsonb) from public,anon,authenticated;
grant execute on function public.cf_management_confirmation_preview(date),public.cf_set_management_confirmation(date,integer,jsonb) to authenticated;
commit;
