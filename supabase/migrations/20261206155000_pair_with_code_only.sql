begin;
do $$
declare owner_slot public.cf_pair_emails%rowtype;
begin
 select * into owner_slot from public.cf_pair_emails limit 1;
 if found and (select count(*) from public.cf_pair_emails)=1 and
    (select count(*) from auth.users where email_confirmed_at is not null and email is not null)=2 then
  insert into public.cf_pair_emails(role,email)
  select case when owner_slot.role='男方' then '女方' else '男方' end,lower(btrim(a.email))
  from auth.users a where a.email_confirmed_at is not null and a.email is not null and lower(btrim(a.email))<>owner_slot.email
  on conflict do nothing;
 end if;
end $$;
create function public.cf_pair_member(p_code text) returns text
language plpgsql security definer set search_path='' as $$
declare own public.cf_pair_emails%rowtype; partner text;
begin
 select p.* into own from public.cf_pair_emails p join auth.users a on p.email=lower(btrim(a.email))
 where a.id=auth.uid() and a.email_confirmed_at is not null;
 if not found then raise exception 'approved account required' using errcode='42501'; end if;
 select email into partner from public.cf_pair_emails where role<>own.role;
 if partner is null then return 'setup'; end if;
 perform pg_advisory_xact_lock(61061196);
 update public.cf_pair_emails set expires_at='infinity' where pending_user is not null;
 declare result text;
 begin
  result:=public.cf_pair_member(p_code,partner);
  update public.cf_pair_emails set expires_at='infinity' where pending_user is not null;
  return result;
 end;
end $$;
revoke all on function public.cf_pair_member(text) from public,anon,authenticated;
grant execute on function public.cf_pair_member(text) to authenticated;
commit;
