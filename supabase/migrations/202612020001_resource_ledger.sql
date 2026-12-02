-- Additive foundation only: does not read or modify existing health records.
begin;

create table public.cf_resource_accounts (
  user_id uuid not null references auth.users(id) on delete cascade,
  resource text not null check (resource in ('stars', 'wish_tokens', 'care_tokens')),
  balance bigint not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, resource)
);

create table public.cf_resource_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  resource text not null,
  event_key text not null check (length(event_key) between 1 and 160),
  delta bigint not null check (delta <> 0),
  balance_after bigint not null check (balance_after >= 0),
  reason text not null check (length(reason) between 1 and 120),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  foreign key (user_id, resource) references public.cf_resource_accounts(user_id, resource) on delete cascade,
  unique (user_id, resource, event_key)
);

alter table public.cf_resource_accounts enable row level security;
alter table public.cf_resource_ledger enable row level security;
create policy cf_resource_accounts_read_own on public.cf_resource_accounts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy cf_resource_ledger_read_own on public.cf_resource_ledger
  for select to authenticated using ((select auth.uid()) = user_id);

-- No client INSERT/UPDATE/DELETE policy, even for an account's owner.
revoke all on public.cf_resource_accounts, public.cf_resource_ledger from public, anon, authenticated, service_role;
revoke all on sequence public.cf_resource_ledger_id_seq from public, anon, authenticated, service_role;
grant select on public.cf_resource_accounts, public.cf_resource_ledger to authenticated;

-- A trusted backend verifies the health event or purchase, chooses the amount,
-- and derives a stable event key before calling this function. Never expose a
-- generic proxy to this RPC in an Edge Function or ship a service-role key.
create function public.cf_apply_resource_event(
  p_user_id uuid,
  p_resource text,
  p_event_key text,
  p_delta bigint,
  p_reason text,
  p_metadata jsonb default '{}'::jsonb
) returns public.cf_resource_ledger
language plpgsql security definer set search_path = ''
as $$
declare
  v_balance bigint;
  v_entry public.cf_resource_ledger;
begin
  if p_user_id is null or p_resource is null or p_resource not in ('stars', 'wish_tokens', 'care_tokens')
     or p_event_key is null or length(p_event_key) not between 1 and 160
     or p_delta is null or p_delta = 0
     or p_reason is null or length(p_reason) not between 1 and 120
     or p_metadata is null or jsonb_typeof(p_metadata) <> 'object' then
    raise exception 'Invalid resource event' using errcode = '22023';
  end if;

  insert into public.cf_resource_accounts(user_id, resource)
    values (p_user_id, p_resource) on conflict (user_id, resource) do nothing;
  -- Serializes all mutations for this balance, including concurrent first use.
  select balance into v_balance from public.cf_resource_accounts
    where user_id = p_user_id and resource = p_resource for update;

  select * into v_entry from public.cf_resource_ledger
    where user_id = p_user_id and resource = p_resource and event_key = p_event_key;
  if found then
    if v_entry.delta <> p_delta or v_entry.reason <> p_reason or v_entry.metadata <> p_metadata then
      raise exception 'Event key already used with different content' using errcode = '22023';
    end if;
    return v_entry;
  end if;

  -- bigint overflow fails the statement and rolls back; no partial credit.
  v_balance := v_balance + p_delta;
  if v_balance < 0 then
    raise exception 'Insufficient resource balance' using errcode = '23514';
  end if;
  update public.cf_resource_accounts set balance = v_balance, updated_at = now()
    where user_id = p_user_id and resource = p_resource;
  insert into public.cf_resource_ledger(user_id, resource, event_key, delta, balance_after, reason, metadata)
    values (p_user_id, p_resource, p_event_key, p_delta, v_balance, p_reason, p_metadata)
    returning * into v_entry;
  return v_entry;
end;
$$;
revoke all on function public.cf_apply_resource_event(uuid, text, text, bigint, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.cf_apply_resource_event(uuid, text, text, bigint, text, jsonb)
  to service_role;

comment on function public.cf_apply_resource_event(uuid, text, text, bigint, text, jsonb) is
  'Trusted backend only. Verifies immutable event identity, atomically journals credits/debits, prevents negative balances.';
commit;
