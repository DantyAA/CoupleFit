-- Match game/furniture-collision.mjs (world-pixel rectangles centered on the
-- tile). Contact counts as collision, as in the local actor collision rule.
-- This does not rewrite existing layouts; conflicting legacy items remain
-- readable and can be removed or moved to a clear position.
begin;
create function public.cf_home_footprints_overlap(
 a_kind text, a_x integer, a_y integer, b_kind text, b_x integer, b_y integer
) returns boolean language sql immutable set search_path = '' as $$
 select case when a_x is null or a_y is null or b_x is null or b_y is null then false
 else abs((a_x::bigint-b_x::bigint)*48)*2 <=
   (case a_kind when 'bench' then 60 when 'lantern' then 22 when 'planter' then 40 end) +
   (case b_kind when 'bench' then 60 when 'lantern' then 22 when 'planter' then 40 end)
 and abs((a_y::bigint-b_y::bigint)*48)*2 <=
   (case a_kind when 'bench' then 18 when 'lantern' then 18 when 'planter' then 22 end) +
   (case b_kind when 'bench' then 18 when 'lantern' then 18 when 'planter' then 22 end)
 end;
$$;
revoke all on function public.cf_home_footprints_overlap(text,integer,integer,text,integer,integer) from public,anon,authenticated,service_role;

create function public.cf_home_validate_footprint() returns trigger
language plpgsql set search_path = '' as $$
begin
 if new.x is null or new.y is null then return new; end if;
 -- All authoritative writers must take the same couple lock, including future
 -- privileged writers. RPC already holds this lock before accessing furniture.
 perform 1 from public.cf_couples where id=new.couple_id for update;
 if exists(select 1 from public.cf_home_furniture f
   where f.couple_id=new.couple_id and f.id<>new.id and f.x is not null
   and public.cf_home_footprints_overlap(new.kind,new.x,new.y,f.kind,f.x,f.y)) then
   raise exception 'Furniture footprint overlaps' using errcode='22023';
 end if;
 return new;
end; $$;
revoke all on function public.cf_home_validate_footprint() from public,anon,authenticated,service_role;
create trigger cf_home_footprint before insert or update of x,y,kind,couple_id on public.cf_home_furniture
 for each row execute function public.cf_home_validate_footprint();
commit;
