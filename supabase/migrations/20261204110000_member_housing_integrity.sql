-- Local design only: do not deploy until an authoritative world/economy exists
-- and concurrency, relationship changes and migration order are verified.
-- This hardens the dormant housing tables; it does not enable construction.
begin;

create function public.cf_member_home_validate() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- A move or ownership change must use a future explicitly authorized
  -- transaction, not a partial edit that leaves the footprint behind.
  if tg_op = 'UPDATE' then
    raise exception 'Homes are immutable; use a future authorized relocation transaction'
      using errcode = '55000';
  end if;
  perform 1 from public.cf_couple_members
    where user_id = new.owner_id and couple_id = new.couple_id for share;
  if not found then
    raise exception 'Home owner must be a current member' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger cf_member_home_validate_before
before insert or update on public.cf_member_homes
for each row execute function public.cf_member_home_validate();

create function public.cf_member_home_cell_validate() returns trigger
language plpgsql set search_path = '' as $$
declare h public.cf_member_homes%rowtype;
begin
  if tg_op = 'UPDATE' then
    raise exception 'Home cells are immutable' using errcode = '55000';
  end if;
  select * into h from public.cf_member_homes
    where id = new.home_id and couple_id = new.couple_id and region_id = new.region_id
    for key share;
  if not found or new.x::bigint < h.origin_x::bigint or new.y::bigint < h.origin_y::bigint
     or new.x::bigint >= h.origin_x::bigint + h.width::bigint
     or new.y::bigint >= h.origin_y::bigint + h.height::bigint then
    raise exception 'Home cell outside its footprint' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger cf_member_home_cell_validate_before
before insert or update on public.cf_member_home_cells
for each row execute function public.cf_member_home_cell_validate();

create index cf_member_home_cells_home_id_idx on public.cf_member_home_cells(home_id);

-- Deferred checks permit home and cells to be inserted together in any order
-- permitted by the FK; they reject partial footprints at transaction commit.
-- The unique cell key and per-cell rectangle check make count sufficient.
create function public.cf_member_home_check_complete() returns trigger
language plpgsql set search_path = '' as $$
declare target uuid; expected integer; actual bigint;
begin
  if tg_table_name = 'cf_member_homes' then
    target := case when tg_op = 'DELETE' then old.id else new.id end;
  else
    target := case when tg_op = 'DELETE' then old.home_id else new.home_id end;
  end if;
  select width::integer * height::integer into expected
    from public.cf_member_homes where id = target;
  -- Cascading deletion of a home has no remaining footprint to validate.
  if not found then return null; end if;
  select count(*) into actual from public.cf_member_home_cells where home_id = target;
  if actual <> expected then
    raise exception 'Incomplete home footprint' using errcode = '23514';
  end if;
  return null;
end $$;

create constraint trigger cf_member_home_complete_after_home
  after insert or update on public.cf_member_homes
  deferrable initially deferred for each row execute function public.cf_member_home_check_complete();
create constraint trigger cf_member_home_complete_after_cell
  after insert or update or delete on public.cf_member_home_cells
  deferrable initially deferred for each row execute function public.cf_member_home_check_complete();

revoke all on function public.cf_member_home_validate(), public.cf_member_home_cell_validate(),
  public.cf_member_home_check_complete() from public, anon, authenticated, service_role;
commit;
