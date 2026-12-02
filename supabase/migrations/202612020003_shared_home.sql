-- Shared furniture foundation; deliberately independent of local prototype saves.
-- No granting API is implemented: only a database administrator can provision
-- instances. A future provisioning flow must lock the couple and increment
-- the home version in the same transaction; this migration is not production-ready.
begin;
create table public.cf_home_versions (
  couple_id uuid primary key references public.cf_couples(id) on delete cascade,
  version bigint not null default 0 check (version between 0 and 9007199254740991)
);
create table public.cf_home_furniture (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.cf_couples(id) on delete cascade,
  kind text not null check (kind in ('bench','lantern','planter')),
  x integer, y integer,
  check ((x is null and y is null) or
         (x is not null and y is not null and x between 0 and 49 and y between 0 and 36))
);
create unique index cf_home_furniture_occupied on public.cf_home_furniture(couple_id,x,y) where x is not null;
create table public.cf_home_requests (
  couple_id uuid not null references public.cf_couples(id) on delete cascade,
  request_id uuid not null,
  actor uuid not null,
  expected_version bigint not null,
  action text not null,
  item_id uuid not null,
  x integer, y integer,
  response jsonb not null,
  primary key(couple_id,request_id)
);
alter table public.cf_home_versions enable row level security;
alter table public.cf_home_furniture enable row level security;
alter table public.cf_home_requests enable row level security;
revoke all on public.cf_home_versions, public.cf_home_furniture, public.cf_home_requests from public, anon, authenticated, service_role;
grant select on public.cf_home_versions, public.cf_home_furniture to authenticated;
create policy cf_home_versions_member_read on public.cf_home_versions for select to authenticated using (public.cf_is_couple_member(couple_id));
create policy cf_home_furniture_member_read on public.cf_home_furniture for select to authenticated using (public.cf_is_couple_member(couple_id));

create function public.cf_home_snapshot() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_couple uuid; v_result jsonb;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select couple_id into v_couple from public.cf_couple_members where user_id = v_user;
  if v_couple is null then raise exception 'Couple membership required' using errcode = '42501'; end if;
  select jsonb_build_object('version', coalesce((select version from public.cf_home_versions where couple_id = v_couple),0),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'x',x,'y',y) order by id)
      from public.cf_home_furniture where couple_id = v_couple), '[]'::jsonb)) into v_result;
  return v_result;
end; $$;

create function public.cf_home_apply(p_request_id uuid,p_expected_version bigint,p_action text,p_item_id uuid,p_x integer,p_y integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid(); v_couple uuid; v_version bigint; v_item public.cf_home_furniture%rowtype;
 v_request public.cf_home_requests%rowtype; v_response jsonb;
begin
 if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_request_id is null or p_item_id is null or p_expected_version is null or p_expected_version < 0 or p_expected_version > 9007199254740991
   or p_action is null or p_action not in ('place','move','remove')
   or (p_action='remove' and (p_x is not null or p_y is not null))
   or (p_action in ('place','move') and (p_x is null or p_y is null or p_x not between 0 and 49 or p_y not between 0 and 36)) then
   raise exception 'Invalid request' using errcode='22023';
 end if;
 select couple_id into v_couple from public.cf_couple_members where user_id=v_user;
 if v_couple is null then raise exception 'Couple membership required' using errcode='42501'; end if;
 -- A couple-level lock serializes first-use initialization, inventory changes and requests.
 perform 1 from public.cf_couples where id=v_couple for update;
 select * into v_request from public.cf_home_requests where couple_id=v_couple and request_id=p_request_id;
 if found then
   if v_request.actor is distinct from v_user or v_request.expected_version is distinct from p_expected_version
     or v_request.action is distinct from p_action or v_request.item_id is distinct from p_item_id
     or v_request.x is distinct from p_x or v_request.y is distinct from p_y then
     raise exception 'Request ID already used' using errcode='22023';
   end if;
   return v_request.response;
 end if;
 insert into public.cf_home_versions(couple_id) values(v_couple) on conflict do nothing;
 select version into v_version from public.cf_home_versions where couple_id=v_couple;
 if v_version<>p_expected_version then raise exception 'Version conflict' using errcode='40001'; end if;
 if v_version=9007199254740991 then raise exception 'Version limit' using errcode='22003'; end if;
 select * into v_item from public.cf_home_furniture where id=p_item_id and couple_id=v_couple for update;
 if not found then raise exception 'Furniture unavailable' using errcode='22023'; end if;
 if (p_action='place' and v_item.x is not null) or (p_action in ('move','remove') and v_item.x is null) then
   raise exception 'Furniture state invalid' using errcode='22023';
 end if;
 if p_action in ('place','move') and exists(select 1 from public.cf_home_furniture
    where couple_id=v_couple and x=p_x and y=p_y and id<>p_item_id) then
   raise exception 'Tile occupied' using errcode='22023';
 end if;
 update public.cf_home_furniture set x=p_x,y=p_y where id=p_item_id returning * into v_item;
 update public.cf_home_versions set version=version+1 where couple_id=v_couple returning version into v_version;
 v_response := jsonb_build_object('version',v_version,'item',jsonb_build_object('id',v_item.id,'kind',v_item.kind,'x',v_item.x,'y',v_item.y));
 insert into public.cf_home_requests(couple_id,request_id,actor,expected_version,action,item_id,x,y,response)
   values(v_couple,p_request_id,v_user,p_expected_version,p_action,p_item_id,p_x,p_y,v_response);
 return v_response;
end; $$;
revoke all on function public.cf_home_snapshot(), public.cf_home_apply(uuid,bigint,text,uuid,integer,integer) from public, anon;
grant execute on function public.cf_home_snapshot(), public.cf_home_apply(uuid,bigint,text,uuid,integer,integer) to authenticated;
commit;
