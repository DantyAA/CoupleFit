begin;
create table public.cf_pair_emails (
 role text primary key check(role in ('男方','女方')),
 email text not null unique check(email=lower(btrim(email)) and email<>''),
 pending_user uuid references auth.users(id) on delete set null,
 pending_hash bytea,
 expires_at timestamptz
);
alter table public.cf_pair_emails enable row level security;
revoke all on public.cf_pair_emails from public,anon,authenticated;
insert into public.cf_pair_emails(role,email) select role,email from public.cf_member_invites;
insert into public.cf_pair_emails(role,email)
select case when raw_user_meta_data->>'requested_role'='女方' then '女方' else '男方' end,lower(btrim(email))
from auth.users
where email_confirmed_at is not null and email is not null
 and (select count(*) from auth.users where email_confirmed_at is not null and email is not null)=1
 and not exists(select 1 from public.cf_pair_emails)
on conflict do nothing;

create function public.cf_pair_member(p_code text,p_partner_email text) returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); approved public.cf_pair_emails%rowtype; partner public.cf_pair_emails%rowtype; other_email text:=lower(btrim(p_partner_email));
begin
 if u is null or p_code is null or p_code !~ '^[0-9]{6}$' then
   raise exception 'invalid pairing request' using errcode='22023';
 end if;
 perform pg_advisory_xact_lock(61061196);
 select p.* into approved from public.cf_pair_emails p join auth.users a on lower(btrim(a.email))=p.email
 where a.id=u and a.email_confirmed_at is not null;
 if not found then raise exception 'approved email required' using errcode='42501'; end if;
 if exists(select 1 from public.cf_members m where m.user_id=u) then return 'matched'; end if;
 if exists(select 1 from public.cf_members m where m.role=approved.role) then
   raise exception 'role already bound' using errcode='42501';
 end if;
 if other_email is null or other_email='' or other_email=approved.email then return 'email'; end if;
 select * into partner from public.cf_pair_emails where role<>approved.role;
 if not found then
   insert into public.cf_pair_emails(role,email)
   values(case when approved.role='男方' then '女方' else '男方' end,other_email)
   returning * into partner;
 end if;
 if partner.email<>other_email then
   if partner.pending_user is not null or exists(select 1 from public.cf_members m where m.role=partner.role) then return 'email'; end if;
   update public.cf_pair_emails set email=other_email where role=partner.role;
 end if;
 update public.cf_pair_emails set pending_user=u,pending_hash=sha256(convert_to(p_code,'UTF8')),
 expires_at=now()+interval '15 minutes' where role=approved.role;
 select * into partner from public.cf_pair_emails where role<>approved.role;
 if partner.pending_user is null or partner.expires_at<=now() or partner.pending_hash is distinct from sha256(convert_to(p_code,'UTF8')) then
   return 'waiting';
 end if;
 if not exists(select 1 from auth.users a where a.id=partner.pending_user and a.email_confirmed_at is not null and lower(btrim(a.email))=partner.email)
 or exists(select 1 from public.cf_members m where m.user_id=partner.pending_user or m.role=partner.role)
 then raise exception 'partner unavailable' using errcode='42501'; end if;
 insert into public.cf_members(user_id,role) values(u,approved.role),(partner.pending_user,partner.role);
 update public.cf_pair_emails set pending_user=null,pending_hash=null,expires_at=null;
 insert into public.cf_daily_task_settings(start_day) values ((now() at time zone 'Asia/Shanghai')::date) on conflict(id) do nothing;
 return 'matched';
end $$;
revoke all on function public.cf_pair_member(text,text) from public,anon,authenticated;
grant execute on function public.cf_pair_member(text,text) to authenticated;
revoke execute on function public.cf_bind_daily_member(text,text) from authenticated;
commit;
