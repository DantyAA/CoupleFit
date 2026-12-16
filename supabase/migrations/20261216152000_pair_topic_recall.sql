-- Retrieve statements from both members of the current binding without duplicating history.
create or replace function public.cf_pair_context(p_user uuid,p_query text) returns jsonb
language sql stable security definer set search_path='' as $$
 with pair as (
 select a.user_id me,b.user_id other from public.cf_members a join public.cf_members b on a.user_id<>b.user_id where a.user_id=p_user
 ), normalized as (
 select translate(p_query,'的了着，。！？、 ','') q
 ),terms as (
 select distinct substr(q,i,2) term from normalized cross join lateral generate_series(1,least(150,length(q)-1)) i
 where substr(q,i,2) !~ '[[:space:][:punct:]]'
 ), entries as (
 select t.seq,t.question,t.created_at,m.role,
 t.question ~ '(和|跟|告诉|提醒|转告|转达|给).{0,6}(媳妇|老婆|老公|妻子|先生|丈夫|女方|男方|她|他|TA).{0,4}(说|讲|留|早|晚|记得)' as possible_request,
 (select count(*) from terms where strpos(translate(t.question,'的了着，。！？、 ',''),term)>0) hits
 from public.cf_private_turns t join public.cf_members m on m.user_id=t.owner_id cross join pair
 where ((t.owner_id=me and t.settings->>'partner'=other::text)
 or (t.owner_id=other and t.settings->>'partner'=me::text))
 ), ranked as (
 select *,row_number() over(partition by role order by hits desc,seq desc) as priority,
 row_number() over(partition by role order by seq desc) as recent, row_number() over(partition by role,possible_request order by seq desc) as relay_rank from entries
 )
 select coalesce(jsonb_agg(jsonb_build_object('speaker',role,'said',question,'time',created_at,'matched',hits>0) order by seq),'[]')
 from ranked where (possible_request and relay_rank<=3) or recent<=4 or (hits>0 and priority<=8)
$$;
revoke execute on function public.cf_pair_context(uuid,text) from public,anon,authenticated;
grant execute on function public.cf_pair_context(uuid,text) to service_role;
