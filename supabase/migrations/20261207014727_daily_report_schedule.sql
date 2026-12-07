begin;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
-- The random scheduler credential is generated inside Postgres and never
-- appears in source, a cron command string, a response, or the browser.
do $$declare token text;begin
 if not exists(select 1 from vault.secrets where name='couplefit_daily_worker_token') then
 token:=gen_random_uuid()::text||gen_random_uuid()::text;
 perform vault.create_secret(token,'couplefit_daily_worker_token','CoupleFit report worker only');
 else select decrypted_secret into token from vault.decrypted_secrets where name='couplefit_daily_worker_token';end if;
 insert into public.cf_daily_worker_auth(id,token_hash) values(true,sha256(convert_to(token,'UTF8')))
 on conflict(id) do update set token_hash=excluded.token_hash;
end $$;
create function public.cf_daily_report_wake(p_mode text default 'work') returns bigint
language plpgsql security definer set search_path='' as $$
declare request_id bigint;token text;
begin
 if p_mode is null or p_mode not in ('work','diagnostic') then raise exception 'invalid mode';end if;
 select decrypted_secret into token from vault.decrypted_secrets where name='couplefit_daily_worker_token';
 if token is null then raise exception 'worker credential missing';end if;
 select net.http_post(url:='https://uaedhyqvaiazpvfsixqg.supabase.co/functions/v1/daily-health-report',
 headers:=jsonb_build_object('Content-Type','application/json','x-report-worker-key',token),
 body:=jsonb_build_object('mode',p_mode),timeout_milliseconds:=120000) into request_id;
 return request_id;
end $$;
revoke all on function public.cf_daily_report_wake(text) from public,anon,authenticated;
grant execute on function public.cf_daily_report_wake(text) to service_role;
-- 23:00 Asia/Shanghai is enforced by enqueue, independent of cron's timezone.
-- Five-minute polling also recovers missed runs and failed cleanup.
-- Enable explicitly only after the synthetic API check and frontend rollout.
select cron.alter_job(cron.schedule('couplefit-daily-health-reports','*/5 * * * *','select public.cf_daily_report_wake();'),active:=false);
commit;
