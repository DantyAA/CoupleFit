-- Match the current 48px local farm geometry. Static terrain only: dynamic
-- crops, actors and full furniture footprints require future authoritative data.
-- Existing rows are not rewritten. Invalid legacy positions can still be removed.
begin;
create function public.cf_home_static_tile_allowed(p_col integer,p_row integer) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
 x double precision; y double precision; margin double precision := 48 * sqrt(2.0::double precision) / 2;
 segment record; tree record; dx double precision; dy double precision; t double precision;
begin
 if p_col is null or p_row is null or p_col not between 0 and 49 or p_row not between 0 and 36 then return false; end if;
 x := (p_col + 0.5) * 48; y := (p_row + 0.5) * 48;
 if x < 80+margin or x > 2400-80-margin or y < 680+margin or y > 1800-80-margin then return false; end if;
 for segment in select * from (values
  (100.0,590.0,900.0,590.0,72.5),(900.0,590.0,1420.0,820.0,72.5),
  (1420.0,820.0,2250.0,820.0,72.5),(640.0,100.0,640.0,1400.0,50.0)
 ) as v(ax,ay,bx,end_y,r) loop
   dx := segment.bx-segment.ax; dy := segment.end_y-segment.ay;
   t := greatest(0.0,least(1.0,((x-segment.ax)*dx+(y-segment.ay)*dy)/(dx*dx+dy*dy)));
   if sqrt(power(x-(segment.ax+t*dx),2)+power(y-(segment.ay+t*dy),2)) <= segment.r+margin then return false; end if;
 end loop;
 if power((x-1480)/(225+margin),2)+power((y-475)/(125+margin),2) <= 1 then return false; end if;
 if x>=250-margin and x<=800+margin and y>=100-margin and y<=520+margin then return false; end if;
 for tree in select * from (values (360.0,510.0),(870.0,540.0),(250.0,720.0),(920.0,750.0),
  (185.0,1010.0),(1000.0,1110.0),(1810.0,570.0),(2000.0,1090.0),(1700.0,1100.0),
  (1350.0,1300.0),(2200.0,1450.0),(360.0,1450.0)) as v(tx,ty) loop
   if sqrt(power(x-tree.tx,2)+power(y-tree.ty,2)) <= 55+margin then return false; end if;
 end loop;
 return true;
end; $$;
revoke all on function public.cf_home_static_tile_allowed(integer,integer) from public,anon,authenticated,service_role;

create function public.cf_home_validate_static_terrain() returns trigger
language plpgsql set search_path = '' as $$
begin
 if new.x is not null and not public.cf_home_static_tile_allowed(new.x,new.y) then
   raise exception 'Furniture must be placed on available ground' using errcode='22023';
 end if;
 return new;
end; $$;
revoke all on function public.cf_home_validate_static_terrain() from public,anon,authenticated,service_role;
create trigger cf_home_static_terrain before insert or update of x,y on public.cf_home_furniture
 for each row execute function public.cf_home_validate_static_terrain();
commit;
