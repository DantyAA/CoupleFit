create table public.cf_room_messages(
 seq bigint generated always as identity primary key,
 author uuid not null references public.cf_members(user_id) on delete cascade,
 partner uuid not null references public.cf_members(user_id) on delete cascade,
 body text not null check (char_length(body) between 1 and 1500),
 nonce uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 reply_to bigint unique references public.cf_room_messages(seq) on delete cascade,
 claimed boolean not null default false,
 unique(author,nonce), check(author<>partner)
);
alter table public.cf_room_messages enable row level security;
revoke all on public.cf_room_messages from public,anon,authenticated;
grant select on public.cf_room_messages to authenticated;
create policy pair_read on public.cf_room_messages for select to authenticated using
 ((select auth.uid()) in (author,partner));
alter publication supabase_realtime add table public.cf_room_messages;

create function public.cf_room(p_body text default null,p_nonce uuid default null,p_before bigint default null,p_after bigint default 0)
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
 select r.seq,r.created_at,r.body,case when reply_to is null then m.role else '助手' end speaker
 from public.cf_room_messages r join public.cf_members m on m.user_id=r.author
 where me in (author,partner) and other in (author,partner)
 and seq>p_after and (p_before is null or seq<p_before)
 order by case when p_after>0 then seq else -seq end limit 50) t);
end $$;
revoke execute on function public.cf_room(text,uuid,bigint,bigint) from public,anon;
grant execute on function public.cf_room(text,uuid,bigint,bigint) to authenticated;

create function public.cf_room_agent(p_user uuid,p_seq bigint,p_answer text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare msg public.cf_room_messages; called boolean;
begin
 select * into msg from public.cf_room_messages where seq=p_seq and author=p_user and reply_to is null for update;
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
 select r.seq,r.created_at,r.body,case when reply_to is null then m.role else '助手' end speaker
 from public.cf_room_messages r join public.cf_members m on m.user_id=r.author
 where seq<msg.seq and p_user in(author,partner) and msg.partner in(author,partner)
 order by seq desc limit 24) t));
end $$;
revoke execute on function public.cf_room_agent(uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.cf_room_agent(uuid,bigint,text) to service_role;
