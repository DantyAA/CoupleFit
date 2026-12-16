-- Private retrieval and fixed vocabulary. No other user's messages in recall.
create function public.cf_chat_recall(p_thread uuid,p_query text) returns jsonb
language sql stable security definer set search_path='' as $$
 with mine as materialized (
 select seq,thread_id,left(question,500) q,left(answer,800) a,created_at
 from public.cf_private_turns where owner_id=auth.uid()
 ), recent as (
 select * from mine where thread_id=p_thread order by seq desc limit 12
 ), terms as (
 select distinct substr(p_query,i,2) term from generate_series(1,least(80,length(p_query)-1)) i
 where substr(p_query,i,2) !~ '[[:space:][:punct:]]'
 ), ranked as (
 select m.*, (select count(*) from terms where strpos(m.q,term)>0) hits
 from mine m where seq not in(select seq from recent)
 ), related as (
 select * from ranked where hits>0 or thread_id<>p_thread order by hits desc,seq desc limit 6
 )
 select jsonb_build_object('recent',coalesce((select jsonb_agg(jsonb_build_object('question',q,'answer',a) order by seq) from recent),'[]'),
 'past',coalesce((select jsonb_agg(jsonb_build_object('question',q,'date',created_at) order by seq) from related),'[]'))
$$;
revoke execute on function public.cf_chat_recall(uuid,text) from public,anon;
grant execute on function public.cf_chat_recall(uuid,text) to authenticated;

create or replace function public.cf_companion_styles(p_speaker uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(style),'[]') from (
 select settings->>'style' style from public.cf_private_turns
 where settings->>'partner'=p_speaker::text and owner_id<>p_speaker
 and settings->>'style' in ('先倾听','先安慰','留点空间','一起想办法')
 order by seq desc limit 3) t
$$;
create or replace function public.cf_private_chat(p_thread uuid default null,p_delete boolean default false,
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
   values(me,p_thread,p_question,p_answer,p_settings || jsonb_build_object('partner',(select user_id from public.cf_members where user_id<>me)));
   return '[]'::jsonb;
 elsif p_thread is not null then
   return (select coalesce(jsonb_agg(t order by seq),'[]'::jsonb) from (
     select seq,question,answer,settings-'partner'-'style' as settings,created_at from public.cf_private_turns
     where owner_id=me and thread_id=p_thread and (p_before is null or seq<p_before)
     order by seq desc limit 40) t);
 end if;
 return (select coalesce(jsonb_agg(t order by last_seq desc),'[]'::jsonb) from (
  select distinct on(thread_id) thread_id,left(question,32) as title,seq as last_seq,created_at
  from public.cf_private_turns where owner_id=me order by thread_id,seq desc) t);
end $$;
revoke execute on function public.cf_private_chat(uuid,boolean,text,text,jsonb,bigint) from public,anon;
grant execute on function public.cf_private_chat(uuid,boolean,text,text,jsonb,bigint) to authenticated;
