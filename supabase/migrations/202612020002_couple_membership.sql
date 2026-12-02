-- Independent relationship model. Existing health/member tables are untouched.
begin;
create table public.cf_couples (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create table public.cf_couple_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  couple_id uuid not null references public.cf_couples(id) on delete cascade,
  slot smallint not null check (slot in (1, 2)),
  joined_at timestamptz not null default now(),
  unique (couple_id, slot)
);
create table public.cf_couple_invites (
  couple_id uuid primary key references public.cf_couples(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz
);
alter table public.cf_couples enable row level security;
alter table public.cf_couple_members enable row level security;
alter table public.cf_couple_invites enable row level security;
revoke all on public.cf_couples, public.cf_couple_members, public.cf_couple_invites
  from public, anon, authenticated, service_role;
grant select on public.cf_couples, public.cf_couple_members to authenticated;

-- Definer helper prevents recursive membership RLS; identity always comes from JWT.
create function public.cf_is_couple_member(p_couple_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cf_couple_members
    where couple_id = p_couple_id and user_id = (select auth.uid()));
$$;
revoke all on function public.cf_is_couple_member(uuid) from public, anon;
grant execute on function public.cf_is_couple_member(uuid) to authenticated;
create policy cf_couples_read_members on public.cf_couples
  for select to authenticated using (public.cf_is_couple_member(id));
create policy cf_couple_members_read_members on public.cf_couple_members
  for select to authenticated using (public.cf_is_couple_member(couple_id));

create function public.cf_create_couple() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_couple uuid;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if exists (select 1 from public.cf_couple_members where user_id = v_user) then
    raise exception 'Already in a couple' using errcode = '23505';
  end if;
  insert into public.cf_couples default values returning id into v_couple;
  insert into public.cf_couple_members(user_id, couple_id, slot) values (v_user, v_couple, 1);
  return v_couple;
end;
$$;

-- Only slot 1 can issue/rotate an invitation, and only before the partner joins.
-- Two independent cryptographic UUIDs provide ~244 random bits. Only the hash
-- is persisted. Plaintext is returned once; do not log it or put it in URLs.
create function public.cf_create_couple_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_couple uuid;
  v_token text;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select couple_id into v_couple from public.cf_couple_members where user_id = v_user and slot = 1;
  if v_couple is null then raise exception 'Invitation unavailable' using errcode = '42501'; end if;
  perform 1 from public.cf_couples where id = v_couple for update;
  if exists (select 1 from public.cf_couple_members where couple_id = v_couple and slot = 2) then
    raise exception 'Invitation unavailable' using errcode = '42501';
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.cf_couple_invites(couple_id, token_hash, expires_at)
    values (v_couple, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), now() + interval '24 hours')
    on conflict (couple_id) do update set token_hash = excluded.token_hash,
      expires_at = excluded.expires_at, consumed_at = null;
  return v_token;
end;
$$;

create function public.cf_join_couple(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_hash text;
  v_couple uuid;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'Invitation unavailable' using errcode = '22023';
  end if;
  v_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  select couple_id into v_couple from public.cf_couple_invites where token_hash = v_hash;
  if v_couple is null then raise exception 'Invitation unavailable' using errcode = '22023'; end if;
  -- Same lock order as invitation rotation. Row + slot constraints protect races.
  perform 1 from public.cf_couples where id = v_couple for update;
  perform 1 from public.cf_couple_invites where couple_id = v_couple and token_hash = v_hash
    and consumed_at is null and expires_at > now() for update;
  if not found then raise exception 'Invitation unavailable' using errcode = '22023'; end if;
  if exists (select 1 from public.cf_couple_members where user_id = v_user)
    or exists (select 1 from public.cf_couple_members where couple_id = v_couple and slot = 2) then
    raise exception 'Invitation unavailable' using errcode = '22023';
  end if;
  insert into public.cf_couple_members(user_id, couple_id, slot) values (v_user, v_couple, 2);
  update public.cf_couple_invites set consumed_at = now() where couple_id = v_couple;
  return v_couple;
end;
$$;
revoke all on function public.cf_create_couple(), public.cf_create_couple_invite(), public.cf_join_couple(text)
  from public, anon;
grant execute on function public.cf_create_couple(), public.cf_create_couple_invite(), public.cf_join_couple(text)
  to authenticated;
commit;
