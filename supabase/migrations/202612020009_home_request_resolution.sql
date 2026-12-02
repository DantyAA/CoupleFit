-- Unreleased: serialize request cancellation with bound home mutations. Deploy
-- only with compatible clients and after real concurrent-connection testing.
begin;
create table public.cf_home_request_cancellations (
 couple_id uuid not null references public.cf_couples(id) on delete cascade,
 request_id uuid not null, actor uuid not null,
 expected_version bigint not null, action text not null, item_id uuid not null,
 x integer, y integer,
 primary key(couple_id,request_id)
);
alter table public.cf_home_request_cancellations enable row level security;
revoke all on public.cf_home_request_cancellations from public, anon, authenticated, service_role;

create or replace function public.cf_home_apply_bound(
 p_request_id uuid,p_expected_version bigint,p_action text,p_item_id uuid,p_x integer,p_y integer,
 p_expected_actor uuid,p_expected_couple uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_couple uuid;
begin
 -- The lock protocol depends on a fresh snapshot after waiting for the couple lock.
 if current_setting('transaction_isolation') <> 'read committed' then
  raise exception 'Unsupported transaction isolation' using errcode='25001'; end if;
 if v_user is null or p_expected_actor is null or p_expected_couple is null or v_user is distinct from p_expected_actor then
  raise exception 'Request identity mismatch' using errcode='42501'; end if;
 perform 1 from public.cf_couples where id=p_expected_couple for update;
 if not found then raise exception 'Request relationship mismatch' using errcode='42501'; end if;
 select couple_id into v_couple from public.cf_couple_members where user_id=v_user for update;
 if not found or v_couple is distinct from p_expected_couple then raise exception 'Request relationship mismatch' using errcode='42501'; end if;
 if exists(select 1 from public.cf_home_request_cancellations where couple_id=v_couple and request_id=p_request_id) then
  raise exception 'Request cancelled' using errcode='22023'; end if;
 return public.cf_home_apply(p_request_id,p_expected_version,p_action,p_item_id,p_x,p_y)
   || jsonb_build_object('actorId',v_user,'coupleId',v_couple);
end; $$;

create function public.cf_home_resolve_bound(
 p_request_id uuid,p_expected_version bigint,p_action text,p_item_id uuid,p_x integer,p_y integer,
 p_expected_actor uuid,p_expected_couple uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_couple uuid; v_request public.cf_home_requests%rowtype;
 v_cancel public.cf_home_request_cancellations%rowtype;
begin
 -- The lock protocol depends on a fresh snapshot after waiting for the couple lock.
 if current_setting('transaction_isolation') <> 'read committed' then
  raise exception 'Unsupported transaction isolation' using errcode='25001'; end if;
 if v_user is null or p_expected_actor is null or p_expected_couple is null or v_user is distinct from p_expected_actor then
  raise exception 'Request identity mismatch' using errcode='42501'; end if;
 if p_request_id is null or p_item_id is null or p_expected_version is null or p_expected_version<0 or p_expected_version>=9007199254740991
  or p_action is null or p_action not in ('place','move','remove')
  or (p_action='remove' and (p_x is not null or p_y is not null))
  or (p_action in ('place','move') and (p_x is null or p_y is null or p_x not between 0 and 49 or p_y not between 0 and 36)) then
  raise exception 'Invalid request' using errcode='22023'; end if;
 perform 1 from public.cf_couples where id=p_expected_couple for update;
 if not found then raise exception 'Request relationship mismatch' using errcode='42501'; end if;
 select couple_id into v_couple from public.cf_couple_members where user_id=v_user for update;
 if not found or v_couple is distinct from p_expected_couple then raise exception 'Request relationship mismatch' using errcode='42501'; end if;
 select * into v_request from public.cf_home_requests where couple_id=v_couple and request_id=p_request_id;
 if found then
  if v_request.actor is distinct from v_user or v_request.expected_version is distinct from p_expected_version or v_request.action is distinct from p_action
   or v_request.item_id is distinct from p_item_id or v_request.x is distinct from p_x or v_request.y is distinct from p_y then
   raise exception 'Request ID already used' using errcode='22023'; end if;
  return jsonb_build_object('status','committed','actorId',v_user,'coupleId',v_couple,'result',v_request.response);
 end if;
 select * into v_cancel from public.cf_home_request_cancellations where couple_id=v_couple and request_id=p_request_id;
 if found then
  if v_cancel.actor is distinct from v_user or v_cancel.expected_version is distinct from p_expected_version or v_cancel.action is distinct from p_action
   or v_cancel.item_id is distinct from p_item_id or v_cancel.x is distinct from p_x or v_cancel.y is distinct from p_y then
   raise exception 'Request ID already used' using errcode='22023'; end if;
 else
  insert into public.cf_home_request_cancellations values(v_couple,p_request_id,v_user,p_expected_version,p_action,p_item_id,p_x,p_y);
 end if;
 return jsonb_build_object('status','cancelled','actorId',v_user,'coupleId',v_couple);
end; $$;
revoke all on function public.cf_home_resolve_bound(uuid,bigint,text,uuid,integer,integer,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cf_home_resolve_bound(uuid,bigint,text,uuid,integer,integer,uuid,uuid) to authenticated;
commit;
