-- Independent signature skills: selection only; health ledger remains the XP authority.
begin;
alter table public.cf_game_pets
  add column signature_skill text check (signature_skill in ('greeting','starlight','story')),
  add column skill_revision integer not null default 0 check(skill_revision>=0);

create function public.cf_pet_skills(p_species text) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare p public.cf_game_pets%rowtype; earned bigint; unlocked jsonb;
begin
  select * into p from public.cf_game_pets where user_id=auth.uid() and species=p_species;
  if not found then raise exception 'owned pet required' using errcode='42501'; end if;
  select coalesce(sum(c.xp),0) into earned from public.cf_pet_credit_assignments a
    join public.cf_daily_credits c using(user_id,day,slot)
    where a.user_id=p.user_id and a.species=p.species;
  unlocked:=case when earned>=30 then '["greeting"]'::jsonb else '[]'::jsonb end ||
    case when earned>=90 then '["starlight"]'::jsonb else '[]'::jsonb end ||
    case when earned>=180 then '["story"]'::jsonb else '[]'::jsonb end;
  return jsonb_build_object('rule_version',1,'species',p.species,'xp',earned,
    'unlocked',unlocked,'signature_skill',p.signature_skill,'revision',p.skill_revision);
end $$;

create function public.cf_set_pet_skill(p_species text,p_skill text,p_revision integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=public.cf_game_lock_member(); p public.cf_game_pets%rowtype; evidence jsonb;
begin
  if (p_skill is not null and p_skill not in ('greeting','starlight','story'))
     or p_revision is null or p_revision<0 then
    raise exception 'invalid signature skill' using errcode='22023';
  end if;
  select * into p from public.cf_game_pets where user_id=u and species=p_species;
  if not found then raise exception 'owned pet required' using errcode='42501'; end if;
  evidence:=public.cf_pet_skills(p_species);
  if p_skill is not null and not ((evidence->'unlocked') ? p_skill) then
    raise exception 'pet growth required' using errcode='22023';
  end if;
  if p.signature_skill is distinct from p_skill then
    if p.skill_revision<>p_revision then raise exception 'refresh pet skill' using errcode='40001'; end if;
    update public.cf_game_pets set signature_skill=p_skill,skill_revision=skill_revision+1
      where user_id=u and species=p_species;
  end if;
  return public.cf_pet_skills(p_species);
end $$;
revoke all on function public.cf_pet_skills(text),public.cf_set_pet_skill(text,text,integer) from public,anon,authenticated;
grant execute on function public.cf_pet_skills(text),public.cf_set_pet_skill(text,text,integer) to authenticated;
commit;
