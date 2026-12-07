begin;
do $$
declare definition text; updated text;
begin
 definition:=pg_get_functiondef('public.cf_daily_task_read_before_reports(date)'::regprocedure);
 updated:=replace(definition,'today:=local_time::date;', 'today:=(local_time-interval ''5 hours'')::date;');
 updated:=replace(updated,'cutoff:=local_time::time>=time ''23:00'';', 'cutoff:=local_time::time>=time ''23:00'' or local_time::time<time ''05:00'';');
 if position('today:=(local_time-interval' in updated)=0 or position('05:00' in updated)=0 then raise exception 'check-in read guards not found';end if;
 execute updated;

 definition:=pg_get_functiondef('public.cf_daily_task_save_v2_before_cleanup(date,numeric,jsonb,text[],text,text)'::regprocedure);
 updated:=replace(definition,'local_time::time>=time ''23:00''','(local_time::time>=time ''23:00'' or local_time::time<time ''05:00'')');
 if updated=definition then raise exception 'check-in save guard not found'; end if;
 execute updated;

 definition:=pg_get_functiondef('public.cf_daily_photo_remove(date,text,text,text[])'::regprocedure);
 updated:=replace(definition,'stamp::time>=time ''23:00''','(stamp::time>=time ''23:00'' or stamp::time<time ''05:00'')');
 if updated=definition then raise exception 'check-in photo guard not found';end if;
 execute updated;
end $$;
commit;
