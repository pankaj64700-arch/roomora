import React, { useCallback, useEffect, useRef, useState } from 'react';
import Button from './components/ui/Button';
import { supabase } from './lib/supabase';
import './listing-bookings.css';

export function BookingForm({ listing, profile, onClose }) {
  const room = listing.category === 'room';
  const [name, setName] = useState(profile?.display_name || '');
  const [phone, setPhone] = useState(profile?.contact_phone || profile?.phone || '');
  const [address, setAddress] = useState(profile?.contact_address || '');
  const [moveIn, setMoveIn] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, [sent]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await supabase.rpc('request_listing_booking', {
        p_listing: listing.id,
        p_name: name.trim(),
        p_phone: phone.trim(),
        p_address: room ? null : address.trim(),
        p_move_in: room ? moveIn : null,
      });
      if (result.error) setError(result.error.message);
      else setSent(true);
    } catch {
      setError('We couldn’t confirm submission. Check Bookings before trying again.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="booking-form" aria-labelledby="booking-heading">
    <h3 id="booking-heading" tabIndex={-1} ref={heading}>
      {sent ? 'Request sent' : room ? 'Request a room reservation' : 'Confirm delivery details'}
    </h3>
    {sent ? <>
      <p role="status">Follow your request in Bookings. The {room ? 'room owner' : 'seller'} will accept or decline it.</p>
      <Button variant="secondary" onClick={onClose}>Done</Button>
    </> : <form onSubmit={submit}>
      <p>{room
        ? 'The room is reserved when the owner accepts. Your contact details go to the owner.'
        : 'Your contact details and delivery address go to the seller when you send this request.'}</p>
      <label className="form-label">Contact name
        <input autoComplete="name" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={100}/>
      </label>
      <label className="form-label">Phone number
        <input type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} required minLength={7} maxLength={25}/>
      </label>
      {room ? <label className="form-label">Preferred move-in date
        <input type="date" min={new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())} value={moveIn} onChange={e => setMoveIn(e.target.value)} required/>
      </label> : <label className="form-label">Delivery address
        <textarea autoComplete="street-address" placeholder="House or flat number, street, locality, city and PIN code"
          value={address} onChange={e => setAddress(e.target.value)} rows={3} required minLength={10} maxLength={500}/>
      </label>}
      {error && <p role="alert" className="auth-message">{error}</p>}
      <div className="dash-action-row">
        <Button variant="primary" type="submit" disabled={busy}>{busy ? 'Sending…' : room ? 'Send booking request' : 'Place order request'}</Button>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Back</Button>
      </div>
    </form>}
  </section>;
}

export default function ListingBookings({ user }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data, error: failure } = await supabase.from('listing_bookings')
        .select('*').or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
        .order('created_at', { ascending: false });
      if (failure) setError(failure.message);
      else setRows(data || []);
    } catch {
      setError('Bookings could not be loaded. Try refreshing.');
    } finally {
      setLoading(false);
    }
  }, [user.id]);
  useEffect(() => { load(); }, [load]);

  async function update(booking, status) {
    setBusy(booking.id);
    setError('');
    try {
      const { error: failure } = await supabase.rpc('update_listing_booking', {
        p_booking: booking.id, p_status: status,
      });
      if (failure) setError(failure.message);
      else await load();
    } catch {
      setError('We couldn’t confirm the update. Refresh to check the current status.');
    } finally {
      setBusy('');
    }
  }

  function bookingList(title, bookings, incoming) {
    return <section aria-label={title}>
      <h3>{title}</h3>
      {!bookings.length && <p>No booking requests yet.</p>}
      {bookings.map(booking => <article key={booking.id} className="booking-record">
        <header><strong>{booking.listing_title}</strong><span className="booking-status">{booking.status}</span></header>
        <dl>
          <dt>Contact</dt><dd>{booking.contact_name} · {booking.contact_phone}</dd>
          {booking.is_room
            ? <><dt>Move-in date</dt><dd>{booking.move_in_date}</dd></>
            : <><dt>Delivery address</dt><dd className="booking-address">{booking.delivery_address}</dd></>}
        </dl>
        <div className="dash-action-row">
          {incoming && booking.status === 'pending' && <>
            <Button variant="primary" disabled={!!busy} onClick={() => update(booking, 'accepted')}>
              {booking.is_room ? 'Reserve room' : 'Accept order'}
            </Button>
            <Button variant="secondary" disabled={!!busy} onClick={() => update(booking, 'declined')}>Decline</Button>
          </>}
          {((!incoming && booking.status === 'pending') || (incoming && booking.status === 'accepted')) &&
            <Button variant="secondary" disabled={!!busy} onClick={() => update(booking, 'cancelled')}>
              {incoming && booking.is_room ? 'Release reservation' : 'Cancel request'}
            </Button>}
        </div>
      </article>)}
    </section>;
  }

  return <section className="dash-panel booking-workspace">
    <div className="dash-panel-head">
      <h2>Bookings</h2>
      <Button variant="secondary" onClick={load} disabled={loading || !!busy}>Refresh</Button>
    </div>
    {error && <p role="alert" className="auth-message">{error}</p>}
    {loading ? <p role="status">Loading bookings…</p> : <>
      {bookingList('Incoming orders and reservations', rows.filter(row => row.seller_id === user.id), true)}
      {bookingList('My requests', rows.filter(row => row.buyer_id === user.id), false)}
    </>}
  </section>;
}
