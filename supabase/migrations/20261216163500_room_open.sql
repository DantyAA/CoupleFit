create function public.cf_room_open()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('role',m.role,'rows',public.cf_room())
 from public.cf_members m where m.user_id=auth.uid()
$$;
revoke execute on function public.cf_room_open() from public,anon;
grant execute on function public.cf_room_open() to authenticated;
