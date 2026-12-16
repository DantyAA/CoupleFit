alter table public.cf_companion_notes add column hint text check (hint in ('先倾听','先安慰','留点空间','一起想办法'));
drop function public.cf_companion_memory(text,uuid);
create or replace function public.cf_companion_memory(p_body text default null, p_remove uuid default null, p_hint text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); other_id uuid;
begin
 select b.user_id into other_id from public.cf_members a
 join public.cf_members b on a.user_id<>b.user_id where a.user_id=me;
 if other_id is null then raise exception 'pair_required' using errcode='42501'; end if;
 if p_body is not null then
   perform pg_advisory_xact_lock(8121613);
   if p_remove is not null or (select count(*) from public.cf_companion_notes where author=me)>=30
     then raise exception 'memory_full'; end if;
   insert into public.cf_companion_notes(author,partner,body,hint) values(me,other_id,trim(p_body),p_hint);
 elsif p_remove is not null then
   delete from public.cf_companion_notes where id=p_remove and author=me and partner=other_id;
 end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('hint',n.hint,'id',n.id,'author',m.role,'body',n.body,'created',n.created_at)
 order by n.created_at desc),'[]'::jsonb)
 from public.cf_companion_notes n join public.cf_members m on m.user_id=n.author
 where n.author=me and n.partner=other_id);
end $$;
revoke execute on function public.cf_companion_memory(text,uuid,text) from public,anon;
grant execute on function public.cf_companion_memory(text,uuid,text) to authenticated;

-- Only the agent can fetch opted-in coaching styles. Never include free text.
create function public.cf_companion_styles(p_speaker uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(distinct hint),'[]'::jsonb)
 from public.cf_companion_notes where partner=p_speaker and hint is not null
$$;
revoke execute on function public.cf_companion_styles(uuid) from public,anon,authenticated;
grant execute on function public.cf_companion_styles(uuid) to service_role;
