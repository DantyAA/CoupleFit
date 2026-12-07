-- Disposable database only. No messages sent to real people.
begin;
insert into public.cf_members values('00000000-0000-4000-8000-000000000001','男方'),('00000000-0000-4000-8000-000000000002','女方');
update public.cf_daily_task_settings set start_day=(now() at time zone 'Asia/Shanghai')::date-2;
insert into public.cf_daily_tasks(user_id,day,sleep) values('00000000-0000-4000-8000-000000000001',(now() at time zone 'Asia/Shanghai')::date,7);
do $$declare d date:=(now() at time zone 'Asia/Shanghai')::date; a uuid;b uuid;n uuid:=gen_random_uuid(); begin
 if has_table_privilege('authenticated','public.cf_daily_messages','select') or has_function_privilege('anon','public.cf_daily_messages_read(date)','execute') then raise exception 'private surface exposed';end if;
 begin perform public.cf_daily_messages_read(d);raise exception 'anonymous allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true);
 begin perform public.cf_daily_messages_read(d);raise exception 'unbound allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 a:=public.cf_daily_message_send(d,'合成留言',n,null);
 if a<>public.cf_daily_message_send(d,'合成留言',n,null) or (select count(*) from public.cf_daily_messages)<>1 then raise exception 'duplicate retry';end if;
 begin perform public.cf_daily_message_send(d,'另一句话',n,null);raise exception 'nonce conflict allowed';exception when serialization_failure then null;end;
 begin perform public.cf_daily_message_send(d,'   ',gen_random_uuid(),null);raise exception 'blank allowed';exception when invalid_parameter_value then null;end;
 begin perform public.cf_daily_message_send(d+1,'future',gen_random_uuid(),null);raise exception 'future allowed';exception when invalid_parameter_value then null;end;
 begin perform public.cf_daily_message_send(d,repeat('长',501),gen_random_uuid(),null);raise exception 'too long';exception when invalid_parameter_value then null;end;
 if public.cf_daily_messages_read(d)->0->>'mine'<>'true' then raise exception 'self marker wrong';end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
 if public.cf_daily_messages_read(d)->0->>'mine'<>'false' then raise exception 'partner cannot read';end if;
 b:=public.cf_daily_message_send(d,'合成回复',gen_random_uuid(),a);
 begin perform public.cf_daily_message_delete(a);raise exception 'deleted partner message';exception when insufficient_privilege then null;end;
 perform public.cf_daily_message_delete(b);
 if (select body<>'' or not deleted from public.cf_daily_messages where id=b) then raise exception 'withdraw did not clear body';end if;
 delete from public.cf_daily_tasks where day=d;
 if jsonb_array_length(public.cf_daily_messages_read(d))<>2 then raise exception 'notes lost with source';end if;
end $$;
rollback;
