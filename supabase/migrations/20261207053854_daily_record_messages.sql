-- Two registered partners only (cf_members.role is globally unique in this private app).
-- Notes survive raw-photo cleanup and never enter AI scoring or automatic messages.
create table public.cf_daily_messages(
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references public.cf_members(user_id) on delete cascade,
 day date not null,
 body text not null,
 nonce uuid not null,
 reply_to uuid references public.cf_daily_messages(id) on delete set null,
 created_at timestamptz not null default clock_timestamp(),
 deleted boolean not null default false,
 unique(author_id,nonce),
 check((not deleted and char_length(btrim(body)) between 1 and 500) or (deleted and body=''))
);
create index cf_daily_messages_day_created on public.cf_daily_messages(day,created_at,id);
alter table public.cf_daily_messages enable row level security;
revoke all on public.cf_daily_messages from public,anon,authenticated;

create function public.cf_daily_messages_read(p_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb;
begin
 if u is null or not exists(select 1 from public.cf_members where user_id=u) then raise exception 'member required' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'member',m.role,'mine',a.author_id=u,'body',a.body,'createdAt',a.created_at,'replyTo',a.reply_to,'deleted',a.deleted) order by a.created_at,a.id),'[]'::jsonb)
 into result from public.cf_daily_messages a join public.cf_members m on m.user_id=a.author_id where a.day=p_day;
 return result;
end $$;
create function public.cf_daily_message_send(p_day date,p_body text,p_nonce uuid,p_reply_to uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();existing public.cf_daily_messages;result uuid;clean text:=btrim(p_body);
begin
 if u is null or not exists(select 1 from public.cf_members where user_id=u) then raise exception 'member required' using errcode='42501';end if;
 if p_day is null or p_nonce is null or clean is null or char_length(clean) not between 1 and 500 then raise exception 'invalid message' using errcode='22023';end if;
 if p_day<(select start_day from public.cf_daily_task_settings limit 1) or p_day>(now() at time zone 'Asia/Shanghai')::date then raise exception 'invalid day' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text||':daily-messages',0));
 select * into existing from public.cf_daily_messages where author_id=u and nonce=p_nonce;
 if found then
  if existing.day<>p_day or (not existing.deleted and existing.body<>clean) or existing.reply_to is distinct from p_reply_to then raise exception 'nonce conflict' using errcode='40001';end if;
  return existing.id;
 end if;
 if not exists(select 1 from public.cf_daily_tasks where day=p_day) and not exists(select 1 from public.cf_daily_reports where day=p_day) then raise exception 'record required' using errcode='22023';end if;
 if p_reply_to is not null and not exists(select 1 from public.cf_daily_messages where id=p_reply_to and day=p_day and not deleted) then raise exception 'invalid reply' using errcode='22023';end if;
 if (select count(*) from public.cf_daily_messages where author_id=u and day=p_day)>=100 then raise exception 'daily message limit' using errcode='54000';end if;
 insert into public.cf_daily_messages(author_id,day,body,nonce,reply_to) values(u,p_day,clean,p_nonce,p_reply_to) returning id into result;
 return result;
end $$;
create function public.cf_daily_message_delete(p_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();begin
 if u is null or not exists(select 1 from public.cf_members where user_id=u) then raise exception 'member required' using errcode='42501';end if;
 update public.cf_daily_messages set body='',deleted=true where id=p_id and author_id=u;
 if not found then raise exception 'own message required' using errcode='42501';end if;
 return true;
end $$;
revoke all on function public.cf_daily_messages_read(date),public.cf_daily_message_send(date,text,uuid,uuid),public.cf_daily_message_delete(uuid) from public,anon,authenticated;
grant execute on function public.cf_daily_messages_read(date),public.cf_daily_message_send(date,text,uuid,uuid),public.cf_daily_message_delete(uuid) to authenticated;
