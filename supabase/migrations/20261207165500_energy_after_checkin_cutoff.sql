begin;
do $$
declare definition text; updated text;
begin
 definition:=pg_get_functiondef('public.cf_energy_claim(uuid,date)'::regprocedure);
 updated:=replace(definition,'p_day is distinct from stamp::date or stamp::time>=time ''23:00''','(p_day is null or p_day < stamp::date-1 or p_day > stamp::date)');
 if updated=definition then raise exception 'energy cutoff guard not found'; end if;
 execute updated;
end $$;

create function public.cf_energy_backfill_saved() returns bigint[]
language plpgsql security definer set search_path='' as $$
declare local_now timestamp:=statement_timestamp() at time zone 'Asia/Shanghai';
 token text; entry record; requests bigint[]:='{}'; request_id bigint;
begin
 select decrypted_secret into token from vault.decrypted_secrets where name='couplefit_daily_worker_token';
 if token is null then return requests; end if;
 for entry in
  select t.user_id,t.day
  from public.cf_daily_tasks t join public.cf_members m on m.user_id=t.user_id
  left join public.cf_daily_energy e on e.user_id=t.user_id and e.day=t.day
  where t.day between local_now::date-1 and local_now::date
    and (cardinality(t.weight_photos)>0 or nullif(btrim(t.activity),'') is not null)
    and (e.user_id is null or (e.status='ready' and e.source_hash is distinct from public.cf_energy_hash(t.user_id,t.day)))
 loop
  select net.http_post(
    url:='https://uaedhyqvaiazpvfsixqg.supabase.co/functions/v1/daily-energy',
    headers:=jsonb_build_object('Content-Type','application/json','x-report-worker-key',token),
    body:=jsonb_build_object('day',entry.day,'user',entry.user_id),timeout_milliseconds:=90000
  ) into request_id;
  requests:=array_append(requests,request_id);
 end loop;
 return requests;
end $$;
revoke all on function public.cf_energy_backfill_saved() from public,anon,authenticated;
grant execute on function public.cf_energy_backfill_saved() to service_role;
select cron.schedule('couplefit-energy-saved-backfill','5,25,45 15,16,17 * * *','select public.cf_energy_backfill_saved();');
commit;
