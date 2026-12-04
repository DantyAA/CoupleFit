-- Additive v2 audit: preserve the deployed v1 contract for older PWA clients.
-- Award/redemption timestamps are UTC event dates, not the source health day.
-- No new resources, no legacy imports, no personal measurements.
begin;
create function public.cf_resource_history_v2(p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  u uuid:=auth.uid();
  base jsonb:=public.cf_resource_history(p_end);
  first_day date:=(base->>'start_day')::date;
  events jsonb;
begin
  -- v1 validates membership and the finite historical window before any reads.
  with history as (
    select (m.created_at at time zone 'UTC')::date as day,
      'care_award'::text as kind, m.tier::text as source_key,
      jsonb_build_object('tier',m.tier,'tokens',1) as details
    from public.cf_care_milestones m where m.user_id=u
    union all
    select (r.awarded_at at time zone 'UTC')::date,
      'stage_award',r.stage_start::text,
      jsonb_build_object('stage_start',r.stage_start,'tokens',1)
    from public.cf_stage_reviews r where r.user_id=u and r.awarded_at is not null
    union all
    select (k.created_at at time zone 'UTC')::date,
      'keepsake_redemption',k.species,
      jsonb_build_object('species',k.species,'tokens',-1)
    from public.cf_care_keepsakes k where k.user_id=u
    union all
    select (w.claimed_at at time zone 'UTC')::date,
      'wish_selection',w.earned_day::text,
      jsonb_build_object('species',w.species,'earned_day',w.earned_day,'tokens',0)
    from public.cf_wish_claims w where w.user_id=u
  )
  select coalesce(jsonb_agg(jsonb_build_object('day',day,'kind',kind,'source_key',source_key)||details
    order by day desc,kind,source_key),'[]'::jsonb) into events
  from history where day between first_day and p_end;
  return base || jsonb_build_object('schema_version',2,'collection_events',events);
end $$;
revoke all on function public.cf_resource_history_v2(date) from public,anon,authenticated;
grant execute on function public.cf_resource_history_v2(date) to authenticated;
commit;
