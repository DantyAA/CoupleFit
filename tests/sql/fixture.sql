-- Run ONLY on a disposable PostgreSQL database. No production data or keys.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth to anon, authenticated;
create table public.cf_members(user_id uuid primary key, role text unique not null);
create table public.cf_records(user_id uuid references public.cf_members(user_id), day date,
  weight numeric not null, period boolean not null default false, unwell boolean not null default false,
  fat numeric, muscle numeric, water numeric, sleep numeric, primary key(user_id,day));
insert into public.cf_members values
 ('00000000-0000-4000-8000-000000000001','男方'),
 ('00000000-0000-4000-8000-000000000002','女方');
insert into public.cf_records(user_id,day,weight,period,unwell) values
 ('00000000-0000-4000-8000-000000000002',(now() at time zone 'UTC')::date,120,true,false);
