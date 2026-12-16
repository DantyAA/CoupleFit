-- One short-lived lease per foreground tab. Only expose a boolean for the partner.
create table public.cf_room_presence(
 member_id uuid not null references public.cf_members(user_id) on delete cascade,
 tab_id uuid not null,
 expires_at timestamptz not null,
 primary key(member_id,tab_id)
);
alter table public.cf_room_presence enable row level security;
revoke all on public.cf_room_presence from public,anon,authenticated;
create function public.cf_room_ping(p_tab uuid,p_visible boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); other uuid;
begin
 select b.user_id into strict other from public.cf_members a join public.cf_members b on b.user_id<>a.user_id where a.user_id=me;
 delete from public.cf_room_presence where expires_at<=now();
 if p_visible then
  insert into public.cf_room_presence values(me,p_tab,now()+interval '35 seconds')
  on conflict(member_id,tab_id) do update set expires_at=excluded.expires_at;
 else
  delete from public.cf_room_presence where member_id=me and tab_id=p_tab;
 end if;
 return exists(select from public.cf_room_presence where member_id=other and expires_at>now());
end $$;
revoke execute on function public.cf_room_ping(uuid,boolean) from public,anon;
grant execute on function public.cf_room_ping(uuid,boolean) to authenticated;
