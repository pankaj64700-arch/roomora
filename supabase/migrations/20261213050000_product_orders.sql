-- Run once at frontend cutover. Keep historical rows for reconciliation.
lock table public.listing_bookings in share row exclusive mode;
create table public.product_orders (
 id uuid primary key default gen_random_uuid(), listing_id uuid not null,
 buyer_id uuid not null references auth.users(id), seller_id uuid not null references auth.users(id),
 title text not null, price numeric, one_off boolean not null,
 contact_name text not null, phone text not null, address text not null,
 status text not null default 'placed' check(status in ('placed','accepted','packed','shipped','out_for_delivery','completed','declined','cancelled')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (buyer_id<>seller_id)
);
alter table public.product_orders enable row level security;
revoke all on public.product_orders from public,anon,authenticated;
grant select on public.product_orders to authenticated;
create policy participants on public.product_orders for select to authenticated
 using ((select auth.uid()) in (buyer_id,seller_id));
create index orders_buyer on public.product_orders(buyer_id,created_at desc);
create index orders_seller on public.product_orders(seller_id,created_at desc);
create unique index open_product_order on public.product_orders(listing_id,buyer_id)
 where status not in ('completed','declined','cancelled');
create unique index sold_once on public.product_orders(listing_id)
 where one_off and status not in ('declined','cancelled');
insert into public.product_orders(id,listing_id,buyer_id,seller_id,title,one_off,contact_name,phone,address,status,created_at,updated_at)
select b.id,b.listing_id,b.buyer_id,b.seller_id,b.listing_title,coalesce(i.category in ('second_hand','other'),false),
 b.contact_name,b.contact_phone,b.delivery_address,case when b.status='pending' then 'placed' else b.status end,b.created_at,b.created_at
 from public.listing_bookings b left join public.marketplace_items i on i.id=b.listing_id where not b.is_room;

create function public.place_order(p_item uuid,p_name text,p_phone text,p_address text,p_price numeric,p_key uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare item public.marketplace_items; actor uuid:=auth.uid(); single_item boolean;
begin
 if actor is null or p_key is null then raise exception 'Sign in before ordering.'; end if;
 select * into item from public.marketplace_items where id=p_item for update;
 if exists(select 1 from public.product_orders where id=p_key and buyer_id=actor and listing_id=p_item) then return p_key; end if;
 if item.id is null or item.category='room' or item.user_id=actor or item.status is distinct from 'published'
 or item.expires_at is null or item.expires_at<=now() then raise exception 'This item cannot be ordered.'; end if;
 if item.price is null or item.price is distinct from p_price then raise exception 'Price changed. Refresh the listing and review again.'; end if;
 if coalesce(length(trim(p_name)),0) not between 2 and 100 or coalesce(p_phone,'') !~ '^[0-9]{10}$'
 or coalesce(length(trim(p_address)),0) not between 10 and 500 then raise exception 'Check your name, phone and delivery address.';end if;
 single_item:=item.category in ('second_hand','other');
 if exists(select 1 from public.product_orders where listing_id=p_item and status not in ('declined','cancelled')
 and (one_off or single_item or (buyer_id=actor and status<>'completed'))) then raise exception 'Item unavailable or order already open. Check Orders.';end if;
 insert into public.product_orders(id,listing_id,buyer_id,seller_id,title,price,one_off,contact_name,phone,address)
 values(p_key,p_item,actor,item.user_id,item.title,item.price,single_item,trim(p_name),p_phone,trim(p_address));
 insert into public.roomora_alerts(recipient,destination,thread,label) values(item.user_id,'orders',p_key,'New order · '||item.title);
 return p_key;
end $$;

create function public.advance_order(p_id uuid,p_next text) returns void language plpgsql security definer set search_path='' as $$
declare o public.product_orders; actor uuid:=auth.uid();
begin
 select * into o from public.product_orders where id=p_id for update;
 if actor is null or o.id is null or p_next is null or not (
 (actor=o.buyer_id and o.status='placed' and p_next='cancelled') or
 (actor=o.seller_id and ((o.status='placed' and p_next in ('accepted','declined'))
 or (o.status='accepted' and p_next='packed') or (o.status='packed' and p_next='shipped')
 or (o.status='shipped' and p_next='out_for_delivery') or (o.status='out_for_delivery' and p_next='completed'))))
 then raise exception 'Action unavailable. Refresh your orders.'; end if;
 update public.product_orders set status=p_next,updated_at=now() where id=p_id;
 insert into public.roomora_alerts(recipient,destination,thread,label) values(
 case when actor=o.buyer_id then o.seller_id else o.buyer_id end,'orders',p_id,'Order '||replace(p_next,'_',' ')||' · '||o.title);
end $$;
revoke execute on function public.place_order(uuid,text,text,text,numeric,uuid),public.advance_order(uuid,text) from public,anon;
grant execute on function public.place_order(uuid,text,text,text,numeric,uuid),public.advance_order(uuid,text) to authenticated;
update public.roomora_alerts set destination='orders',label=replace(label,'request','order') where destination='bookings';
revoke execute on function public.request_listing_booking(uuid,text,text,text,date),public.update_listing_booking(uuid,text),
 booking_internal.create_request(uuid,text,text,text,date),booking_internal.set_status(uuid,text) from public,anon,authenticated;

create function public.check_inquiry_category() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.marketplace_items where id=new.item_id and category in ('room','second_hand','other'))
 then raise exception 'Enquiries are for rooms and second-hand items.';end if;
 return new;
end $$;
create trigger enquiry_category before insert on public.marketplace_inquiries for each row execute function public.check_inquiry_category();
create trigger chat_category before insert on public.marketplace_conversations for each row execute function public.check_inquiry_category();
create function public.unavailable_items() returns setof uuid language sql stable security definer set search_path='' as $$
 select listing_id from public.product_orders where one_off and status not in ('declined','cancelled')
$$;
revoke execute on function public.unavailable_items() from public,anon;
grant execute on function public.unavailable_items() to authenticated;
