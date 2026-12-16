-- One bound pair in cf_members (unique roles). Membership removal erases shared notes.
create table public.cf_companion_notes (
 id uuid primary key default gen_random_uuid(),
 author uuid not null references public.cf_members(user_id) on delete cascade,
 partner uuid not null references public.cf_members(user_id) on delete cascade,
 body text not null check (char_length(trim(body)) between 1 and 300),
 created_at timestamptz not null default now(),
 check (author <> partner)
);
alter table public.cf_companion_notes enable row level security;
revoke all on public.cf_companion_notes from public, anon, authenticated;
create function public.cf_companion_memory(p_body text default null, p_remove uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); other_id uuid;
begin
 select b.user_id into other_id from public.cf_members a
 join public.cf_members b on a.user_id<>b.user_id where a.user_id=me;
 if other_id is null then raise exception 'pair_required' using errcode='42501'; end if;
 if p_body is not null then
   perform pg_advisory_xact_lock(8121613);
   if p_remove is not null or (select count(*) from public.cf_companion_notes)>=30
     then raise exception 'memory_full'; end if;
   insert into public.cf_companion_notes(author,partner,body) values(me,other_id,trim(p_body));
 elsif p_remove is not null then
   delete from public.cf_companion_notes where id=p_remove and me in (author,partner);
 end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'author',m.role,'body',n.body,'created',n.created_at)
 order by n.created_at desc),'[]'::jsonb)
 from public.cf_companion_notes n join public.cf_members m on m.user_id=n.author
 where me in (n.author,n.partner) and other_id in (n.author,n.partner));
end $$;
revoke execute on function public.cf_companion_memory(text,uuid) from public,anon;
grant execute on function public.cf_companion_memory(text,uuid) to authenticated;
