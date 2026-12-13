import React,{useState,useEffect,useRef} from 'react';
import Button from './components/ui/Button';
import {supabase} from './lib/supabase';
import './orders.css';

const money=value=>value==null?'Original price unavailable':'₹'+Number(value).toLocaleString('en-IN');
const steps=['placed','accepted','packed','shipped','out_for_delivery','completed'];
const labels=['Placed','Accepted','Packed','Shipped','Out for delivery','Completed'];
const actions=['Accept order','Mark packed','Mark shipped','Out for delivery','Complete delivery'];

export function Checkout({listing,profile,onClose,onTrack}) {
 const [name,N]=useState(profile?.display_name||'');
 const [phone,P]=useState((profile?.contact_phone||profile?.phone||'').replace(/\D/g,'').slice(-10));
 const [address,A]=useState(profile?.contact_address||'');
 const [review,R]=useState(false),[busy,B]=useState(false),[error,E]=useState('');
 const [key]=useState(()=>crypto.randomUUID());
 const heading=useRef();
 useEffect(()=>{heading.current?.focus()},[review]);
 async function confirm(){
  if(busy)return;
  B(true);E('');
  try{
   const {data,error}=await supabase.rpc('place_order',{p_item:listing.id,p_name:name.trim(),p_phone:phone,p_address:address.trim(),p_price:listing.price,p_key:key});
   if(error){E(error.message);return}
   onTrack(data);
  }catch{E('Could not confirm delivery of your request. Check Orders before retrying.')}
  finally{B(false)}
 }
 return <div className="ro-order">
  <div className="campus-steps" aria-hidden="true"><span/><span className={review?'ready':''}/></div><h3 ref={heading} tabIndex={-1}>{review?'2 · Review order':'1 · Delivery details'}</h3>
  <strong>{listing.title} · {money(listing.price)}</strong>
  {review?<><p>{name} · {phone}</p><p>{address}</p>
   <p>One item. Your delivery details will be shared with the seller. No payment is taken here.</p>
   {error&&<p role="alert">{error}</p>}
   <Button disabled={busy} onClick={confirm}>{busy?'Placing order…':'Confirm order'}</Button>
   <Button variant="secondary" disabled={busy} onClick={()=>R(false)}>Edit details</Button></>:
   <form onSubmit={e=>{e.preventDefault();E('');R(true)}}>
    <label>Full name<input required autoComplete="name" value={name} maxLength={100} onChange={e=>N(e.target.value)}/></label>
    <label>Mobile number<input required autoComplete="tel-national" inputMode="numeric" pattern="[0-9]{10}" placeholder="10 digits" maxLength={10} value={phone} onChange={e=>P(e.target.value)}/></label>
    <label>Delivery address<textarea required rows={3} maxLength={500} placeholder="House, street, locality, city, state and PIN code" value={address} onChange={e=>A(e.target.value)}/></label>
    <Button type="submit" disabled={name.trim().length<2||address.trim().length<10}>Review order</Button>
    <Button variant="secondary" onClick={onClose}>Back</Button>
   </form>}
 </div>
}

export default function Orders({user,focusId,shop}){
 const [rows,setRows]=useState(null),[error,E]=useState(''),[busy,B]=useState(false);
 const [version,reload]=React.useReducer(x=>x+1,0);
 const [selling,S]=useState(shop),[open,O]=useState(focusId);
 const first=useRef(true);
 useEffect(()=>{
  let live=true,timer;
  async function refresh(){
   try{
    const {data,error}=await supabase.from('product_orders').select('*').order('created_at',{ascending:false});
    if(!live)return;
    if(error)throw error;
    if(first.current&&focusId){
     const row=data.find(x=>x.id===focusId);
     if(row)S(row.seller_id===user.id);
    }
    first.current=false;setRows(data);
   }catch{if(live)E('Orders could not refresh. Try again.')}
   finally{if(live)timer=setTimeout(refresh,15000)}
  }
  refresh();return()=>{live=false;clearTimeout(timer)};
 },[version,user.id,focusId]);
 async function advance(id,next){
  if(busy)return;
  if(['cancelled','declined','completed'].includes(next)&&!window.confirm('Confirm order status — '+next+'?'))return;
  B(true);E('');
  try{
   const {error}=await supabase.rpc('advance_order',{p_id:id,p_next:next});
   if(error)E(error.message);
  }catch{E('Update could not be confirmed. Check the latest status.')}
  finally{B(false);reload()}
 }
 const list=(rows||[]).filter(x=>x[selling?'seller_id':'buyer_id']===user.id).sort((a,b)=>Number(b.id===focusId)-Number(a.id===focusId));
 return <section className="dash-panel ro-orders">
  <div className="dash-action-row">{[false,true].map(v=><Button key={String(v)} aria-pressed={selling===v} variant={selling===v?'primary':'secondary'} onClick={()=>S(v)}>{v?'Incoming orders':'My purchases'}</Button>)}
  <Button variant="secondary" onClick={()=>{E('');reload()}}>Refresh</Button></div>
  {error&&<p role="alert">{error}</p>}
  {!rows&&!error?<p>Loading orders…</p>:rows&&!list.length?<p className="campus-empty">No {selling?'incoming orders':'purchases'} yet.</p>:null}
  {list.map(o=>{
   const index=steps.indexOf(o.status);
   return <article className="ro-order" data-stage={o.status} key={o.id}>
    <small>#{o.id.slice(0,8)} · {new Date(o.created_at).toLocaleString('en-IN')}</small>
    <h3>{o.title} · {money(o.price)}</h3>
    <strong aria-live="polite">{labels[index]||o.status}</strong>{' '}
    <Button variant="secondary" aria-expanded={open===o.id} onClick={()=>O(open===o.id?null:o.id)}>{open===o.id?'Hide details':selling?'Show details':'Track order'}</Button>
    {open===o.id&&<>
     {index>=0&&<ol>{labels.map((label,i)=><li key={label} aria-current={i===index?'step':undefined} className={i<=index?'done':''}>{i<index?'✓ ':''}{label}</li>)}</ol>}
     <div className="campus-delivery"><p>Delivery to <b>{o.contact_name}</b> · {o.phone}</p><p>{o.address}</p></div>
     {selling&&actions[index]&&<Button disabled={busy} onClick={()=>advance(o.id,steps[index+1])}>{actions[index]}</Button>}
     {index===0&&<Button disabled={busy} variant="secondary" onClick={()=>advance(o.id,selling?'declined':'cancelled')}>{selling?'Decline':'Cancel order'}</Button>}
    </>}
   </article>
  })}
 </section>
}