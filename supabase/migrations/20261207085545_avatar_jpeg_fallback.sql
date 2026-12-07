begin;
alter table public.cf_member_display drop constraint cf_member_display_avatar_check;
alter table public.cf_member_display add constraint cf_member_display_avatar_check check(avatar in ('male','female') or (length(avatar)<=110000 and avatar ~ '^data:image/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$'));
create or replace function public.cf_pair_profile_save(p_role text,p_revision integer,p_name text,p_avatar text) returns jsonb language plpgsql security definer set search_path='' as $$
declare actual integer;
begin
 if auth.uid() is null or not exists(select 1 from public.cf_members where user_id=auth.uid()) then raise exception 'member required' using errcode='42501';end if;
 if p_role is null or not exists(select 1 from public.cf_members where role=p_role) or p_revision is null or p_revision<0 or p_name is null or length(btrim(p_name)) not between 1 and 20 or p_avatar is null or not (p_avatar in ('male','female') or (length(p_avatar)<=110000 and p_avatar ~ '^data:image/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$')) then raise exception 'invalid display profile' using errcode='22023';end if;
 perform pg_advisory_xact_lock(61073435);
 select revision into actual from public.cf_member_display where role=p_role;
 if coalesce(actual,0)<>p_revision then raise exception 'profile changed' using errcode='40001';end if;
 insert into public.cf_member_display values(p_role,btrim(p_name),p_avatar,p_revision+1) on conflict(role) do update set display_name=excluded.display_name,avatar=excluded.avatar,revision=excluded.revision;
 return public.cf_pair_profiles();
end $$;
commit;
