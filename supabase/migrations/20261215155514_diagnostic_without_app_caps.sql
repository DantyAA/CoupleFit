do $$
declare body text;
begin
 body:=pg_get_functiondef('public.cf_daily_report_diagnostic_claim()'::regprocedure);
 body:=regexp_replace(body,'if not b.enabled or \(select count\(\*\)[^;]+ then return null;', 'if not b.enabled then return null;');
 if body like '%monthly_attempt_limit%' then raise exception 'Review diagnostic claim';end if;
 execute body;
end $$;
