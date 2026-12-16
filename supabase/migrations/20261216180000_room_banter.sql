create or replace function public.cf_room_agent(p_user uuid,p_seq bigint,p_answer text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare msg public.cf_room_messages; called boolean;
begin
 select * into msg from public.cf_room_messages where seq=p_seq and author=p_user and reply_to is null and not is_topic for update;
 if not found then return null; end if;
 called:=msg.body ~ '[@＠](乐乐|助手|猫猫|小猫|猫|陪伴助手)';
 if not called and exists(select from public.cf_room_messages where seq>msg.seq and p_user in(author,partner)) then return null; end if;
 if p_answer is not null then
  if not msg.claimed then return null; end if;
  insert into public.cf_room_messages(author,partner,body,nonce,reply_to)
  values(msg.author,msg.partner,p_answer,gen_random_uuid(),msg.seq) on conflict(reply_to) do nothing;
  return to_jsonb(true);
 end if;
 if msg.claimed or msg.created_at<now()-interval '5 minutes' then return null; end if;
 update public.cf_room_messages set claimed=true where seq=msg.seq;
 return jsonb_build_object('called',called,'question',msg.body,'callbacks',(
 select coalesce(jsonb_agg(c order by seq desc),'[]') from (
  select seq,created_at,body from public.cf_room_messages
  where author=p_user and partner=msg.partner and reply_to is null and not is_topic
    and seq<msg.seq and created_at>=now()-interval '7 days'
    and char_length(body)<=100
    and body ~ '(乐乐|懒猫|笨猫|傻猫|破猫|臭猫|养你|包在我身上|我保证|我发誓|我最|我闭着眼|打赌|哈哈)'
    and body !~ '(别闹|别开玩笑|别提|不舒服|难受|难过|伤心|疼|吵架|生气|分手|离婚|减肥|体重|健康|热量|受伤|自杀|家暴)'
  order by seq desc limit 8
 ) c),'messages',(
 select coalesce(jsonb_agg(t order by seq),'[]') from (
 select r.seq,r.created_at,r.body,case when reply_to is null and not r.is_topic then m.role else '助手' end speaker
 from public.cf_room_messages r join public.cf_members m on m.user_id=r.author
 where seq<msg.seq and p_user in(author,partner) and msg.partner in(author,partner)
 order by seq desc limit 24) t));
end $$;
revoke execute on function public.cf_room_agent(uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.cf_room_agent(uuid,bigint,text) to service_role;
