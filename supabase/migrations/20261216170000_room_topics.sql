alter table public.cf_room_messages add column is_topic boolean not null default false;
create or replace function public.cf_room(p_body text default null,p_nonce uuid default null,p_before bigint default null,p_after bigint default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); other uuid; msg public.cf_room_messages;
begin
 select b.user_id into strict other from public.cf_members a join public.cf_members b on b.user_id<>a.user_id where a.user_id=me;
 if p_body is not null then
  if char_length(trim(p_body)) not between 1 and 1000 then raise exception 'invalid_body'; end if;
  insert into public.cf_room_messages(author,partner,body,nonce) values(me,other,trim(p_body),p_nonce)
  on conflict(author,nonce) do nothing returning * into msg;
  if msg.seq is null then
   select * into strict msg from public.cf_room_messages where author=me and nonce=p_nonce and partner=other and body=trim(p_body);
  end if;
  return to_jsonb(msg.seq);
 end if;
 return (select coalesce(jsonb_agg(t order by seq),'[]') from (
 select r.seq,r.created_at,r.body,case when reply_to is null and not r.is_topic then m.role else '助手' end speaker
 from public.cf_room_messages r join public.cf_members m on m.user_id=r.author
 where me in (author,partner) and other in (author,partner)
 and seq>p_after and (p_before is null or seq<p_before)
 order by case when p_after>0 then seq else -seq end limit 50) t);
end $$;
revoke execute on function public.cf_room(text,uuid,bigint,bigint) from public,anon;
grant execute on function public.cf_room(text,uuid,bigint,bigint) to authenticated;

create or replace function public.cf_room_agent(p_user uuid,p_seq bigint,p_answer text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare msg public.cf_room_messages; called boolean;
begin
 select * into msg from public.cf_room_messages where seq=p_seq and author=p_user and reply_to is null and not is_topic for update;
 if not found then return null; end if;
 called:=msg.body ~ '[@＠](助手|猫猫|小猫|猫|陪伴助手)';
 if not called and exists(select from public.cf_room_messages where seq>msg.seq and p_user in(author,partner)) then return null; end if;
 if p_answer is not null then
  if not msg.claimed then return null; end if;
  insert into public.cf_room_messages(author,partner,body,nonce,reply_to)
  values(msg.author,msg.partner,p_answer,gen_random_uuid(),msg.seq) on conflict(reply_to) do nothing;
  return to_jsonb(true);
 end if;
 if msg.claimed or msg.created_at<now()-interval '5 minutes' then return null; end if;
 update public.cf_room_messages set claimed=true where seq=msg.seq;
 return jsonb_build_object('called',called,'question',msg.body,'messages',(
 select coalesce(jsonb_agg(t order by seq),'[]') from (
 select r.seq,r.created_at,r.body,case when reply_to is null and not r.is_topic then m.role else '助手' end speaker
 from public.cf_room_messages r join public.cf_members m on m.user_id=r.author
 where seq<msg.seq and p_user in(author,partner) and msg.partner in(author,partner)
 order by seq desc limit 24) t));
end $$;
revoke execute on function public.cf_room_agent(uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.cf_room_agent(uuid,bigint,text) to service_role;

-- One lease for both members. Never treat an opener as a human utterance.
create table public.cf_room_topics(
 a uuid references public.cf_members(user_id) on delete cascade,
 b uuid references public.cf_members(user_id) on delete cascade,
 at_time timestamptz not null,
 last_seq bigint not null,
 lease uuid,
 primary key(a,b)
);
alter table public.cf_room_topics enable row level security;
revoke all on public.cf_room_topics from public,anon,authenticated;
create function public.cf_room_topic(p_user uuid,p_lease uuid default null,p_answer text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare other uuid; lo uuid; hi uuid; token uuid; tail bigint; snapshot bigint;
begin
 select b.user_id into strict other from public.cf_members a join public.cf_members b on b.user_id<>a.user_id where a.user_id=p_user;
 lo:=least(other,p_user); hi:=greatest(other,p_user);
 if not exists(select from public.cf_room_presence where member_id=p_user and expires_at>now()) then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended(lo::text,0));
 if p_lease is not null then lock table public.cf_room_messages in share row exclusive mode; end if;
 select coalesce(max(seq),0) into tail from public.cf_room_messages where lo in(author,partner) and hi in(author,partner);
 if p_lease is not null then
  update public.cf_room_topics set lease=null where a=lo and b=hi and lease=p_lease and at_time>now()-interval '90 seconds' returning last_seq into snapshot;
  if snapshot is distinct from tail or p_answer is null then return null; end if;
  insert into public.cf_room_messages(author,partner,body,nonce,is_topic,claimed)
  values(p_user,other,p_answer,gen_random_uuid(),true,true);
  return to_jsonb(true);
 end if;
 if exists(select from public.cf_room_messages where seq=tail and (is_topic or created_at>now()-interval '30 minutes'))
 or exists(select from public.cf_room_topics where a=lo and b=hi and at_time>now()-interval '6 hours')
 then return null; end if;
 token:=gen_random_uuid();
 insert into public.cf_room_topics values(lo,hi,now(),tail,token)
 on conflict(a,b) do update set at_time=excluded.at_time,last_seq=excluded.last_seq,lease=excluded.lease;
 return jsonb_build_object('lease',token,'messages',(
 select coalesce(jsonb_agg(t order by seq),'[]') from (
 select r.seq,r.created_at,r.body,case when r.reply_to is null and not r.is_topic then m.role else '助手' end speaker
 from public.cf_room_messages r join public.cf_members m on m.user_id=r.author
 where lo in(author,partner) and hi in(author,partner)
 order by seq desc limit 16) t));
end $$;
revoke execute on function public.cf_room_topic(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.cf_room_topic(uuid,uuid,text) to service_role;
