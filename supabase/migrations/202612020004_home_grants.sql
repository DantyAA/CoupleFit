-- Internal trusted-backend primitive only. This does not validate or create
-- health rewards; callers must independently authorize the entitlement.
begin;
create table public.cf_home_grant_requests (
  request_id uuid primary key,
  couple_id uuid not null references public.cf_couples(id) on delete cascade,
  expected_version bigint not null check (expected_version between 0 and 9007199254740991),
  kind text not null check (kind in ('bench','lantern','planter')),
  quantity integer not null check (quantity between 1 and 20),
  response jsonb not null
);
alter table public.cf_home_grant_requests enable row level security;
revoke all on public.cf_home_grant_requests from public, anon, authenticated, service_role;

create function public.cf_home_grant(p_request_id uuid, p_couple_id uuid,
  p_expected_version bigint, p_kind text, p_quantity integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_existing public.cf_home_grant_requests%rowtype;
  v_version bigint;
  v_items jsonb;
  v_response jsonb;
begin
  if p_request_id is null or p_couple_id is null or p_expected_version is null
    or p_expected_version not between 0 and 9007199254740991
    or p_kind is null or p_kind not in ('bench','lantern','planter')
    or p_quantity is null or p_quantity not between 1 and 20 then
    raise exception 'Invalid grant request' using errcode = '22023';
  end if;

  -- The same lock is used by cf_home_apply. A failed request rolls back its
  -- inventory, version and receipt as one transaction.
  perform 1 from public.cf_couples where id = p_couple_id for update;
  if not found then raise exception 'Couple unavailable' using errcode = '22023'; end if;

  select * into v_existing from public.cf_home_grant_requests where request_id = p_request_id;
  if found then
    if v_existing.couple_id is distinct from p_couple_id
      or v_existing.expected_version is distinct from p_expected_version
      or v_existing.kind is distinct from p_kind
      or v_existing.quantity is distinct from p_quantity then
      raise exception 'Request ID already used' using errcode = '22023';
    end if;
    return v_existing.response;
  end if;

  insert into public.cf_home_versions(couple_id) values (p_couple_id) on conflict do nothing;
  select version into v_version from public.cf_home_versions where couple_id = p_couple_id;
  if v_version <> p_expected_version then raise exception 'Version conflict' using errcode = '40001'; end if;
  if v_version = 9007199254740991 then raise exception 'Version limit' using errcode = '22003'; end if;

  with new_items as (
    insert into public.cf_home_furniture(couple_id, kind)
    select p_couple_id, p_kind from pg_catalog.generate_series(1,p_quantity)
    returning id, kind, x, y
  )
  select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'x',x,'y',y) order by id)
    into v_items from new_items;
  update public.cf_home_versions set version = version + 1 where couple_id = p_couple_id returning version into v_version;
  v_response := jsonb_build_object('version',v_version,'items',v_items);
  insert into public.cf_home_grant_requests(request_id,couple_id,expected_version,kind,quantity,response)
    values(p_request_id,p_couple_id,p_expected_version,p_kind,p_quantity,v_response);
  return v_response;
end; $$;
revoke all on function public.cf_home_grant(uuid,uuid,bigint,text,integer) from public, anon, authenticated, service_role;
grant execute on function public.cf_home_grant(uuid,uuid,bigint,text,integer) to service_role;
commit;
