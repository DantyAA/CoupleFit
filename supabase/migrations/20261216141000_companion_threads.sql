create table public.cf_private_turns (
 owner_id uuid not null references public.cf_members(user_id) on delete cascade,
 thread_id uuid not null,
 seq bigint generated always as identity,
 question text not null check(char_length(question) between 1 and 1000),
 answer text not null check(char_length(answer) between 1 and 12000),
 settings jsonb not null check(pg_column_size(settings)<512),
 created_at timestamptz not null default now(),
 primary key(owner_id,thread_id,seq)
);
alter table public.cf_private_turns enable row level security;
revoke all on public.cf_private_turns from public,anon,authenticated;
create function public.cf_private_chat(p_thread uuid default null,p_delete boolean default false,
 p_question text default null,p_answer text default null,p_settings jsonb default null,p_before bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not exists(select from public.cf_members where user_id=me) then raise exception 'member_required' using errcode='42501'; end if;
 if p_delete then
   delete from public.cf_private_turns where owner_id=me and thread_id=p_thread;
   return '[]'::jsonb;
 elsif p_question is not null then
   insert into public.cf_private_turns(owner_id,thread_id,question,answer,settings)
   values(me,p_thread,p_question,p_answer,p_settings);
   return '[]'::jsonb;
 elsif p_thread is not null then
   return (select coalesce(jsonb_agg(t order by seq),'[]'::jsonb) from (
     select seq,question,answer,settings,created_at from public.cf_private_turns
     where owner_id=me and thread_id=p_thread and (p_before is null or seq<p_before)
     order by seq desc limit 40) t);
 end if;
 return (select coalesce(jsonb_agg(t order by last_seq desc),'[]'::jsonb) from (
  select distinct on(thread_id) thread_id,left(question,32) as title,seq as last_seq,created_at
  from public.cf_private_turns where owner_id=me order by thread_id,seq desc) t);
end $$;
revoke execute on function public.cf_private_chat(uuid,boolean,text,text,jsonb,bigint) from public,anon;
grant execute on function public.cf_private_chat(uuid,boolean,text,text,jsonb,bigint) to authenticated;
