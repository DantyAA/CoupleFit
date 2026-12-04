-- Validate new/changed measurements at the database boundary, including direct API writes.
-- Existing rows, RLS, rewards and storage are not modified.
-- UTC+1 permits a legitimate next local calendar day in positive-offset time zones;
-- household timezone is not yet configured. Bounds are input quality, not medical targets.
begin;
create function public.cf_validate_record_write() returns trigger
language plpgsql security invoker set search_path='' as $$
declare
  fresh boolean := true;
  day_limit date := (statement_timestamp() at time zone 'UTC')::date + 1;
begin
  if tg_op = 'UPDATE' then
    fresh := new.user_id is distinct from old.user_id or new.day is distinct from old.day;
  end if;
  if fresh then
    if new.day is null or not isfinite(new.day) or new.day > day_limit then
      raise exception 'invalid measurement date' using errcode='22023';
    end if;
  end if;
  -- On an existing unchanged identity, allow corrections one field at a time,
  -- without forcing the user to erase or repair unrelated legacy values.
  if fresh or new.weight is distinct from old.weight then
    if new.weight is null or not (new.weight between 1 and 600) then
      raise exception 'invalid measurement weight (jin)' using errcode='22023';
    end if;
  end if;
  if fresh or new.fat is distinct from old.fat then
    if new.fat is not null and not (new.fat between 1 and 75) then
      raise exception 'invalid measurement fat (percent)' using errcode='22023';
    end if;
  end if;
  if fresh or new.muscle is distinct from old.muscle then
    if new.muscle is not null and not (new.muscle between 1 and 300) then
      raise exception 'invalid measurement muscle (kg)' using errcode='22023';
    end if;
  end if;
  if fresh or new.water is distinct from old.water then
    if new.water is not null and not (new.water between 1 and 100) then
      raise exception 'invalid measurement water (percent)' using errcode='22023';
    end if;
  end if;
  if fresh or new.sleep is distinct from old.sleep then
    if new.sleep is not null and not (new.sleep between 0 and 24) then
      raise exception 'invalid measurement sleep (hours)' using errcode='22023';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.cf_validate_record_write() from public,anon,authenticated;
create trigger cf_validate_record_write before insert or update on public.cf_records
for each row execute function public.cf_validate_record_write();
commit;
