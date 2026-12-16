-- Count sessions, never store chat contents or infer the provider's bill.
create table public.cf_professional_sessions (
  lease uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default clock_timestamp()
);
alter table public.cf_professional_sessions enable row level security;
revoke all on public.cf_professional_sessions from public, anon, authenticated;
grant select, insert on public.cf_professional_sessions to service_role;

create function public.cf_professional_claim() returns uuid
language plpgsql security invoker set search_path = '' as $$
declare stamp timestamptz; token uuid;
begin
  perform pg_advisory_xact_lock(612161930);
  stamp := clock_timestamp();
  if not coalesce((select enabled from public.cf_daily_ai_budget where id),false)
    or (select count(*) from public.cf_professional_sessions
        where started_at >= date_trunc('month', stamp at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai') >= 100
  then return null; end if;
  insert into public.cf_professional_sessions(started_at) values(stamp) returning lease into token;
  return token;
end $$;
revoke execute on function public.cf_professional_claim() from public, anon, authenticated;
grant execute on function public.cf_professional_claim() to service_role;
