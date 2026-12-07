begin;
do $$
declare definition text; updated text;
begin
 definition:=pg_get_functiondef('public.cf_daily_report_claim()'::regprocedure);
 updated:=replace(definition,'''tasks'',to_jsonb(t),','''tasks'',to_jsonb(t),''energyEvidence'',(select e.result from public.cf_daily_energy e where e.user_id=j.user_id and e.day=j.day and e.status=''ready'' and e.source_hash=public.cf_energy_hash(j.user_id,j.day)),');
 if definition=updated then raise exception 'daily report evidence insertion point missing'; end if;
 execute updated;
end $$;
commit;
