begin;
select pg_advisory_xact_lock(61061195);
update public.cf_daily_task_settings set start_day=date '2026-12-07',split_day=date '2026-12-07' where id;
-- Requested reset only. Counts/audit of API spending are deliberately retained.
insert into public.cf_daily_photo_cleanup(path,user_id)
select distinct p.path,t.user_id from public.cf_daily_tasks t
cross join lateral (select unnest(t.meal_photos||t.weight_photos) as path union all select jsonb_array_elements_text(e.value->'photos') from jsonb_each(t.meal_entries) e) p
where t.day<date '2026-12-07' on conflict do nothing;
delete from public.cf_daily_report_jobs where day<date '2026-12-07';
delete from public.cf_daily_review_queue where day<date '2026-12-07';
delete from public.cf_daily_reports where day<date '2026-12-07';
delete from public.cf_daily_tasks where day<date '2026-12-07';
delete from public.cf_management_evidence where day<date '2026-12-07';
delete from public.cf_records where day<date '2026-12-07';
commit;
