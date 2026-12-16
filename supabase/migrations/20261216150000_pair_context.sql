-- Retrieve statements from both members of the current binding without duplicating history.
create function public.cf_pair_context(p_user uuid,p_query text) returns jsonb
language sql stable security definer set search_path='' as $$
 with pair as (
 select a.user_id me,b.user_id other from public.cf_members a join public.cf_members b on a.user_id<>b.user_id where a.user_id=p_user
 ),terms as (
 select distinct substr(p_query,i,2) term from generate_series(1,least(100,length(p_query)-1)) i
 where substr(p_query,i,2) !~ '[[:space:][:punct:]]'
 ), entries as (
 select t.seq,t.question,t.created_at,m.role,
 t.question ~ '(和|跟|告诉|提醒|转告|转达|给).{0,6}(媳妇|老婆|老公|妻子|先生|丈夫|女方|男方|她|他|TA).{0,4}(说|讲|留|早|晚|记得)' as possible_request,
 (select count(*) from terms where strpos(t.question,term)>0) hits
 from public.cf_private_turns t join public.cf_members m on m.user_id=t.owner_id cross join pair
 where ((t.owner_id=me and t.settings->>'partner'=other::text)
 or (t.owner_id=other and t.settings->>'partner'=me::text))
 ), ranked as (
 select *,row_number() over(partition by role order by hits desc,seq desc) as priority,
 row_number() over(partition by role order by seq desc) as recent, row_number() over(partition by role,possible_request order by seq desc) as relay_rank from entries
 )
 select coalesce(jsonb_agg(jsonb_build_object('speaker',role,'said',question,'time',created_at) order by seq),'[]')
 from ranked where (possible_request and relay_rank<=3) or recent<=4 or (hits>0 and priority<=8)
$$;
revoke execute on function public.cf_pair_context(uuid,text) from public,anon,authenticated;
grant execute on function public.cf_pair_context(uuid,text) to service_role;

-- Reuse the hand journal, with a fixed recipient and no check-in prerequisite.
alter table public.cf_daily_messages add column recipient uuid references public.cf_members(user_id) on delete cascade;
create function public.cf_relay(p_body text,p_nonce uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); other_id uuid; d date:=(now() at time zone 'Asia/Shanghai')::date; saved public.cf_daily_messages;
begin
 select b.user_id into other_id from public.cf_members a join public.cf_members b on a.user_id<>b.user_id where a.user_id=me;
 if other_id is null then raise exception 'pair required' using errcode='42501';end if;
 if p_nonce is null or p_body is null or char_length(trim(p_body)) not between 1 and 500 then raise exception 'invalid message';end if;
 perform pg_advisory_xact_lock(hashtextextended(me::text||':daily-messages',0));
 select * into saved from public.cf_daily_messages where author_id=me and nonce=p_nonce;
 if found then
  if saved.deleted or saved.recipient is distinct from other_id or saved.body<>trim(p_body) then raise exception 'nonce conflict';end if;
  return saved.id;
 end if;
 if (select count(*) from public.cf_daily_messages where author_id=me and day=d)>=100 then raise exception 'daily message limit';end if;
 insert into public.cf_daily_messages(author_id,recipient,day,body,nonce) values(me,other_id,d,trim(p_body),p_nonce) returning * into saved;
 return saved.id;
end $$;
create function public.cf_relay_inbox() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(t order by t.created_at desc),'[]') from (
 select id,body,day,created_at,author_id=auth.uid() as mine from public.cf_daily_messages
 where recipient is not null and not deleted and auth.uid() in(author_id,recipient)
 order by created_at desc limit 50) t
$$;
revoke execute on function public.cf_relay(text,uuid),public.cf_relay_inbox() from public,anon;
grant execute on function public.cf_relay(text,uuid),public.cf_relay_inbox() to authenticated;
