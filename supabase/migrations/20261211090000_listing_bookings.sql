create table public.listing_bookings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null,
  listing_title text not null,
  is_room boolean not null,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  seller_id uuid not null references auth.users(id) on delete cascade,
  contact_name text not null,
  contact_phone text not null,
  delivery_address text,
  move_in_date date,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  check (buyer_id <> seller_id),
  check ((is_room and delivery_address is null and move_in_date is not null)
      or (not is_room and delivery_address is not null and move_in_date is null))
);
create index listing_bookings_buyer on public.listing_bookings (buyer_id, created_at desc);
create index listing_bookings_seller on public.listing_bookings (seller_id, created_at desc);
create unique index listing_bookings_one_open_per_buyer
  on public.listing_bookings (listing_id, buyer_id)
  where status in ('pending', 'accepted');
create unique index listing_bookings_one_reservation
  on public.listing_bookings (listing_id)
  where is_room and status = 'accepted';

alter table public.listing_bookings enable row level security;
revoke all on public.listing_bookings from public, anon, authenticated;
grant select on public.listing_bookings to authenticated;
create policy "Booking participants read their requests" on public.listing_bookings
  for select to authenticated using ((select auth.uid()) in (buyer_id, seller_id));

create schema if not exists booking_internal;
revoke all on schema booking_internal from public;
grant usage on schema booking_internal to authenticated;

create function booking_internal.create_request(
  p_listing uuid, p_name text, p_phone text, p_address text, p_move_in date
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  seller uuid;
  title text;
  room_booking boolean;
  booking_id uuid;
begin
  if actor is null then raise exception 'Sign in to book a listing.'; end if;
  if p_listing is null then
    raise exception 'Choose a published listing.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('listing_booking:' || p_listing::text, 0));
  select user_id, mi.title, category = 'room' into seller, title, room_booking
    from public.marketplace_items mi where id = p_listing and status = 'published'
    and expires_at > now() for share;
  if seller is null then raise exception 'This listing is no longer available.'; end if;
  if seller = actor then raise exception 'You cannot book your own listing.'; end if;
  if coalesce(char_length(btrim(p_name)), 0) not between 2 and 100
     or coalesce(char_length(btrim(p_phone)), 0) not between 7 and 25
     or btrim(p_phone) !~ '^[+0-9 ()-]+$'
     or length(regexp_replace(p_phone, '[^0-9]', '', 'g')) not between 7 and 15 then
    raise exception 'Enter a valid contact name and phone number.';
  end if;
  if room_booking then
    if p_move_in is null or p_move_in < (now() at time zone 'Asia/Kolkata')::date then
      raise exception 'Enter a move-in date of today or later.';
    end if;
    if exists (select 1 from public.listing_bookings where listing_id = p_listing and is_room and status = 'accepted') then
      raise exception 'This room is already reserved.';
    end if;
  elsif coalesce(char_length(btrim(p_address)), 0) not between 10 and 500 then
    raise exception 'Enter a complete delivery address.';
  end if;

  insert into public.listing_bookings
    (listing_id, listing_title, is_room, buyer_id, seller_id,
      contact_name, contact_phone, delivery_address, move_in_date)
  values (p_listing, title, room_booking, actor, seller, btrim(p_name), btrim(p_phone),
    case when not room_booking then btrim(p_address) end, case when room_booking then p_move_in end)
  on conflict (listing_id, buyer_id) where status in ('pending', 'accepted')
  do nothing returning id into booking_id;
  if booking_id is null then raise exception 'You already have an active request for this listing.'; end if;
  return booking_id;
end;
$$;

create function booking_internal.set_status(p_booking uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  booking public.listing_bookings%rowtype;
begin
  select * into booking from public.listing_bookings where id = p_booking;
  if actor is null or booking.id is null or actor not in (booking.buyer_id, booking.seller_id) then
    raise exception 'Booking not found.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('listing_booking:' || booking.listing_id::text, 0));
  select * into strict booking from public.listing_bookings where id = p_booking for update;
  if p_status = 'cancelled'
    and ((actor = booking.buyer_id and booking.status = 'pending')
      or (actor = booking.seller_id and booking.status = 'accepted')) then
    update public.listing_bookings set status = p_status where id = p_booking;
    return;
  end if;
  if actor <> booking.seller_id or booking.status <> 'pending'
    or p_status is null or p_status not in ('accepted', 'declined') then
    raise exception 'This booking is no longer awaiting that action.';
  end if;
  if p_status = 'accepted' then
    perform 1 from public.marketplace_items where id = booking.listing_id
      and user_id = actor and status = 'published' and expires_at > now()
      and (category = 'room') = booking.is_room for share;
    if not found then raise exception 'This listing is no longer available.'; end if;
  end if;
  update public.listing_bookings set status = p_status where id = p_booking;
  if booking.is_room and p_status = 'accepted' then
    update public.listing_bookings set status = 'declined'
      where listing_id = booking.listing_id
        and is_room and status = 'pending';
  end if;
end;
$$;

create function public.request_listing_booking(
  p_listing uuid, p_name text, p_phone text, p_address text, p_move_in date
) returns uuid language sql security invoker set search_path = '' as $$
  select booking_internal.create_request(p_listing,p_name,p_phone,p_address,p_move_in);
$$;
create function public.update_listing_booking(p_booking uuid, p_status text)
returns void language sql security invoker set search_path = '' as $$
  select booking_internal.set_status(p_booking,p_status);
$$;

revoke all on function booking_internal.create_request(uuid,text,text,text,date),
  booking_internal.set_status(uuid,text),
  public.request_listing_booking(uuid,text,text,text,date),
  public.update_listing_booking(uuid,text) from public, anon, authenticated;
grant execute on function booking_internal.create_request(uuid,text,text,text,date),
  booking_internal.set_status(uuid,text),
  public.request_listing_booking(uuid,text,text,text,date),
  public.update_listing_booking(uuid,text) to authenticated;
