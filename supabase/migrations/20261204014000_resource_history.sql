-- Read-only, per-member resource audit. No health measurements, partner data,
-- legacy imports, balance mutations or new reward rules. UTC dates remain explicit.
begin;
create function public.cf_resource_history(p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  u uuid:=auth.uid();
  today date:=(statement_timestamp() at time zone 'UTC')::date;
  first_day date;
begin
  if u is null or not exists(select 1 from public.cf_members where user_id=u) then
    raise exception 'member required' using errcode='42501';
  end if;
  if p_end is null or not isfinite(p_end) or p_end>today or p_end<date '1900-01-14' then
    raise exception 'invalid history end day' using errcode='22023';
  end if;
  first_day:=p_end-13;
  return jsonb_build_object(
    'schema_version',1,'server_day',today,'start_day',first_day,'end_day',p_end,
    'credits',coalesce((
      select jsonb_agg(jsonb_build_object('day',c.day,'slot',c.slot,'kind',c.kind,
        'coins',c.coins,'food',c.food,'xp',c.xp,'species',a.species,
        'stage_start',c.stage_start,'goal_version',c.goal_version)
        order by c.day desc,c.slot)
      from public.cf_daily_credits c
      left join public.cf_pet_credit_assignments a on
        (a.user_id,a.day,a.slot)=(c.user_id,c.day,c.slot)
      where c.user_id=u and c.day between first_day and p_end
    ),'[]'::jsonb),
    'spends',coalesce((
      select jsonb_agg(jsonb_build_object('day',s.day,'request_id',s.request_id,
        'species',s.species,'item',s.item,'coins',s.coins,'food',s.food)
        order by s.day desc,s.created_at desc,s.request_id)
      from public.cf_game_spends s
      where s.user_id=u and s.day between first_day and p_end
    ),'[]'::jsonb)
  );
end $$;
revoke all on function public.cf_resource_history(date) from public,anon,authenticated;
grant execute on function public.cf_resource_history(date) to authenticated;
commit;
