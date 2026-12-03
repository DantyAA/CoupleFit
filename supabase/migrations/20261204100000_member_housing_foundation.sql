-- Housing foundation only. No build RPC is granted: the authoritative shared
-- terrain, farm occupancy and economy are not yet available. In particular,
-- local browser resources must never be accepted as proof of a build cost.
-- Do not deploy until a server-authoritative build transaction, overlap checks,
-- and concurrency / relationship-change tests are implemented.
begin;

create table public.cf_member_homes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.cf_couples(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  region_id text not null check (region_id ~ '^[a-z][a-z0-9_-]{0,63}$'),
  origin_x integer not null,
  origin_y integer not null,
  width smallint not null check (width between 1 and 32),
  height smallint not null check (height between 1 and 32),
  created_at timestamptz not null default now(),
  unique (couple_id, owner_id),
  unique (id, couple_id, region_id)
);

-- One reservation per world cell. Future writers must serialize on the couple
-- lock and validate against all authoritative terrain and furniture, then debit
-- resources and insert the complete footprint in the same DB transaction.
create table public.cf_member_home_cells (
  couple_id uuid not null,
  region_id text not null check (region_id ~ '^[a-z][a-z0-9_-]{0,63}$'),
  x integer not null,
  y integer not null,
  home_id uuid not null,
  primary key (couple_id, region_id, x, y),
  foreign key (home_id, couple_id, region_id) references public.cf_member_homes(id, couple_id, region_id) on delete cascade
);

-- Home placement is visible to the bound pair. No health or private account
-- data belongs in these records. All mutation remains disabled for clients.
alter table public.cf_member_homes enable row level security;
alter table public.cf_member_home_cells enable row level security;
revoke all on public.cf_member_homes, public.cf_member_home_cells from public, anon, authenticated, service_role;
grant select on public.cf_member_homes, public.cf_member_home_cells to authenticated;
create policy cf_member_homes_read on public.cf_member_homes for select to authenticated
  using (public.cf_is_couple_member(couple_id));
create policy cf_member_home_cells_read on public.cf_member_home_cells for select to authenticated
  using (public.cf_is_couple_member(couple_id));
commit;
