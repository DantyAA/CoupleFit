-- Read-only competition confirmation coverage. Never a score, winner or payout.
-- Reuse live per-day consent/revision checks; no private partner records exposed.
begin;
create function public.cf_competition_confirmation_coverage() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); today date:=(statement_timestamp() at time zone 'UTC')::date;
  d date; confirmed boolean; daily jsonb:='[]'::jsonb; windows jsonb:='[]'::jsonb;
  win record; days jsonb; observed integer; mutual integer; fair integer; fair_mutual integer;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u and role in ('男方','女方')) then
    raise exception 'member required' using errcode='42501';
  end if;
  -- Only dates already reached. Each date is checked once in a consistent read snapshot.
  for d in select date '2026-12-02'+i from generate_series(0,27) i
    where date '2026-12-02'+i<=today order by i loop
    confirmed:=coalesce((public.cf_management_confirmation_preview(d)->>'both_confirmed')::boolean,false);
    daily:=daily || jsonb_build_array(jsonb_build_object('day',d,'both_confirmed',confirmed,
      'fair_observation',d between date '2026-12-05' and date '2026-12-09'));
  end loop;
  for win in select * from (values
    (1,date '2026-12-02',date '2026-12-08'),(2,date '2026-12-09',date '2026-12-15'),
    (3,date '2026-12-16',date '2026-12-22'),(4,date '2026-12-23',date '2026-12-29'),
    (5,date '2026-12-02',date '2026-12-29')) as v(id,start_day,end_day) order by id loop
    select coalesce(jsonb_agg(x order by x->>'day'),'[]'::jsonb),
      count(*),count(*) filter(where (x->>'both_confirmed')::boolean),
      count(*) filter(where (x->>'fair_observation')::boolean),
      count(*) filter(where (x->>'fair_observation')::boolean and (x->>'both_confirmed')::boolean)
    into days,observed,mutual,fair,fair_mutual
    from jsonb_array_elements(daily) x
    where (x->>'day')::date between win.start_day and win.end_day;
    windows:=windows || jsonb_build_array(jsonb_build_object(
      'id',win.id,'start_day',win.start_day,'end_day',win.end_day,
      'observed_days',observed,'both_confirmed_days',mutual,
      'fair_observation_days',fair,'fair_both_confirmed_days',fair_mutual,'days',days));
  end loop;
  return jsonb_build_object('rule',1,'as_of',today,'windows',windows);
end $$;
revoke all on function public.cf_competition_confirmation_coverage() from public,anon,authenticated;
grant execute on function public.cf_competition_confirmation_coverage() to authenticated;
commit;
