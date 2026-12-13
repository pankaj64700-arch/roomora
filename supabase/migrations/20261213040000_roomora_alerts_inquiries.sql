create table public.roomora_alerts (
 id uuid primary key default gen_random_uuid(),
 recipient uuid not null references auth.users(id) on delete cascade,
 destination text not null, thread uuid, label text not null,
 created_at timestamptz not null default now(), seen boolean not null default false
);
create index roomora_alerts_recent on public.roomora_alerts(recipient,created_at desc);
alter table public.roomora_alerts enable row level security;
revoke all on public.roomora_alerts from public, anon, authenticated;
grant select,update(seen) on public.roomora_alerts to authenticated;
create policy own_alerts on public.roomora_alerts for select to authenticated using (recipient=(select auth.uid()));
create policy seen_alerts on public.roomora_alerts for update to authenticated using (recipient=(select auth.uid())) with check (recipient=(select auth.uid()));

create function public.roomora_notify() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='marketplace_messages' then
  insert into public.roomora_alerts(recipient,destination,thread,label)
  select case when new.sender_id=c.buyer_id then c.seller_id else c.buyer_id end,'chat',c.id,'New message'
  from public.marketplace_conversations c where c.id=new.conversation_id;
 elsif tg_op='INSERT' then
  insert into public.roomora_alerts(recipient,destination,label)
  values(new.seller_id,'bookings','New request · '||new.listing_title);
 elsif new.status is distinct from old.status then
  insert into public.roomora_alerts(recipient,destination,label)
  values(case when auth.uid()=new.buyer_id then new.seller_id else new.buyer_id end,'bookings','Request '||new.status||' · '||new.listing_title);
 end if;
 return new;
end $$;
revoke execute on function public.roomora_notify() from public,anon,authenticated;
create trigger booking_alert after insert or update of status on public.listing_bookings for each row execute function public.roomora_notify();
create trigger message_alert after insert on public.marketplace_messages for each row execute function public.roomora_notify();

create function public.submit_listing_inquiry(p_item_id uuid,p_message text) returns uuid language plpgsql security invoker set search_path='' as $$
begin
 perform public.create_marketplace_inquiry(p_item_id,p_message);
 return public.start_marketplace_conversation(p_item_id,p_message);
end $$;
revoke execute on function public.submit_listing_inquiry(uuid,text) from public,anon;
grant execute on function public.submit_listing_inquiry(uuid,text) to authenticated;
revoke insert,update on public.marketplace_inquiries from public,anon,authenticated;
grant update(status,updated_at) on public.marketplace_inquiries to authenticated;