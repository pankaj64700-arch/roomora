import {Checkout} from './Orders';
import Button from './components/ui/Button';
import DialogOverlay from './components/ui/DialogOverlay';
import React,{useEffect,useMemo,useState} from 'react';
import {ShoppingBag,Bookmark,X,MapPin,Phone,UserRound,Pencil,Trash2,Send} from 'lucide-react';
import {supabase} from './lib/supabase';
import MarketplaceToolbar from './components/marketplace/MarketplaceToolbar';
import ListingSkeleton from './components/marketplace/ListingSkeleton';
import MarketplaceRows from './components/marketplace/MarketplaceRows';
import MarketplaceGallery from './components/marketplace/MarketplaceGallery';
import './marketplace.css';
import './marketplace-crud.css';

const rows=[['room','Rooms'],['furniture','Furniture'],['stationery','Stationery'],['second_hand','Other second-hand items']];
const fallback={room:'https://images.unsplash.com/photo-1560185008-b033106af5c3?auto=format&fit=crop&w=900&q=85',furniture:'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=85',stationery:'https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?auto=format&fit=crop&w=900&q=85',second_hand:'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&q=85'};
const catLabel=c=>rows.find(x=>x[0]===c)?.[1]||'Marketplace item';

export default function MarketplacePanel({user,profile,initialItem,onTrack,onChatStarted}){
 const [unavailable,setUnavailable]=useState([]);
 useEffect(()=>{let live=true;supabase.rpc('unavailable_items').then(({data})=>{if(live)setUnavailable(data||[])});return()=>{live=false}},[]);
 const [checkoutOpen,setCheckoutOpen]=useState(false);
 const [items,setItems]=useState([]),[profiles,setProfiles]=useState({}),[q,setQ]=useState(''),[category,setCategory]=useState('all'),[selected,setSelected]=useState(initialItem),[saved,setSaved]=useState([]),[loading,setLoading]=useState(true),[chat,setChat]=useState(''),[message,setMessage]=useState(''),[notice,setNotice]=useState(''),[edit,setEdit]=useState(null),[savingEdit,setSavingEdit]=useState(false);
 const load=async()=>{if(!supabase||!user)return;setLoading(true);setNotice('');const [pub,own,fav]=await Promise.all([supabase.from('marketplace_items').select('*').eq('status','published').gt('expires_at',new Date().toISOString()).order('published_at',{ascending:false}),supabase.from('marketplace_items').select('*').eq('user_id',user.id).order('created_at',{ascending:false}),supabase.from('marketplace_favorites').select('item_id').eq('user_id',user.id)]);const requestError=pub.error||own.error||fav.error;if(requestError){setNotice(requestError.message);setLoading(false);return}const map=new Map();[...(pub.data||[]),...(own.data||[])].forEach(x=>map.set(x.id,x));const list=[...map.values()];setItems(list);setSaved((fav.data||[]).map(x=>x.item_id));const ids=[...new Set(list.map(x=>x.user_id).filter(Boolean))];if(ids.length){const {data:p}=await supabase.from('profiles').select('id,display_name,phone,contact_email,contact_phone,contact_address').in('id',ids);setProfiles(Object.fromEntries((p||[]).map(x=>[x.id,x])))}setLoading(false)};
 useEffect(()=>{load()},[user?.id]);
 const toggleSave=async id=>{if(!user)return;setNotice('');const isSaved=saved.includes(id);setSaved(v=>isSaved?v.filter(x=>x!==id):[...v,id]);const result=isSaved?await supabase.from('marketplace_favorites').delete().eq('user_id',user.id).eq('item_id',id):await supabase.from('marketplace_favorites').insert({user_id:user.id,item_id:id});if(result.error){setSaved(v=>isSaved?[...v,id]:v.filter(x=>x!==id));setNotice(result.error.message)}};
 const matches=i=>`${i.title||''} ${i.description||''} ${i.locality||''} ${i.city||''}`.toLowerCase().includes(q.trim().toLowerCase());
 const closeListing=()=>{setInquiryError("");setChat("");setMessage("");setCheckoutOpen(false);setSelected(null);};
 const imageFor=(i,c)=>i.image_url||i.image_urls?.[0]||i.image||fallback[c];
 const grouped=useMemo(()=>Object.fromEntries(rows.map(([c])=>[c,items.filter(i=>(category==='all'||category===c||(category==='second_hand'&&['second_hand','other'].includes(i.category)))&&(c==='second_hand'?['second_hand','other'].includes(i.category):i.category===c)&&matches(i))])),[items,q,category]);
 const [sendingInquiry,setSendingInquiry]=useState(false);
 const [inquiryError,setInquiryError]=useState('');
 const sendInquiry=async()=>{
  if(!selected||!message.trim()||sendingInquiry)return;
  setSendingInquiry(true);setInquiryError('');
  try{
   const {data,error}=await supabase.rpc('submit_listing_inquiry',{p_item_id:selected.id,p_message:message.trim()});
   if(error){setInquiryError(error.message);return}
   setMessage('');setChat('Inquiry sent.');onChatStarted?.(data);
  }catch{setInquiryError('Could not confirm delivery. Check Chat before retrying.')}
  finally{setSendingInquiry(false)}
 };
 const deleteItem=async item=>{if(!window.confirm(`Delete “${item.title}”? This cannot be undone.`))return;const {error}=await supabase.from('marketplace_items').delete().eq('id',item.id).eq('user_id',user.id);if(error){setNotice(error.message);return}setSelected(null);setNotice('Listing deleted.');setItems(current=>current.filter(entry=>entry.id!==item.id))};
 const saveEdit=async()=>{if(!edit)return;setSavingEdit(true);const {data,error}=await supabase.from('marketplace_items').update({title:edit.title.trim(),description:edit.description.trim(),price:Number(edit.price)||0,city:edit.city.trim(),locality:edit.locality.trim(),category:edit.category}).eq('id',edit.id).eq('user_id',user.id).select().single();setSavingEdit(false);if(error){setNotice(error.message);return}setEdit(null);setSelected(data);setNotice('Listing updated.');setItems(current=>current.map(entry=>entry.id===data.id?data:entry))};
 return <section className="marketplace-panel">
  <MarketplaceToolbar query={q} onQueryChange={setQ} category={category} onCategoryChange={setCategory}/>
  {notice&&<div className="auth-message">{notice}</div>}
  {loading?<ListingSkeleton/>:notice&&!items.length?<div className="student-empty"><Button variant="secondary" className="outline-btn" onClick={load}>Retry</Button></div>:!Object.values(grouped).some(list=>list.length)?<p className="student-empty">No listings match your search.</p>:<MarketplaceRows rows={rows} grouped={grouped} user={user} saved={saved} onSelect={setSelected} onSave={toggleSave} onEdit={setEdit} onDelete={deleteItem} imageFor={imageFor}/>}
  {selected&&<DialogOverlay onMouseDown={e=>e.target===e.currentTarget&&closeListing()}><section className="auth-modal marketplace-detail-modal" role="dialog" aria-modal="true" aria-labelledby="listing-detail-title"><Button variant="secondary" iconOnly className="modal-close" aria-label="Close listing details" onClick={closeListing}><X size={18}/></Button><MarketplaceGallery item={selected}/><span className="market-detail-category">{catLabel(selected.category)} {selected.user_id===user?.id?' · Your listing':''}</span><h2 id="listing-detail-title">{selected.title}</h2><p>{selected.description}</p><strong className="market-modal-price">₹{Number(selected.price||0).toLocaleString('en-IN')}</strong><p><MapPin size={14}/> {selected.locality}, {selected.city}</p><div className="publisher-box"><div className="row-icon"><UserRound size={18}/></div><div><b>{profiles[selected.user_id]?.display_name||'Publisher'}</b><span>{selected.user_id===user?.id?'This is your listing.':(profiles[selected.user_id]?.contact_phone||profiles[selected.user_id]?.phone||profiles[selected.user_id]?.contact_email||'Contact details unavailable.')}</span></div></div>{selected.user_id===user?.id?<div className="dash-action-row"><Button variant="primary" className="dash-primary" onClick={()=>setEdit({...selected})}><Pencil size={16}/> Edit listing</Button><Button variant="secondary" className="outline-btn" onClick={()=>deleteItem(selected)}><Trash2 size={16}/> Delete listing</Button></div>:<>{checkoutOpen
    ? <Checkout onTrack={onTrack} key={selected.id} listing={selected} profile={profile} onClose={()=>setCheckoutOpen(false)}/>
    : selected.category!=='room'&&selected.status==='published'&&new Date(selected.expires_at)>new Date()&&<div className="dash-action-row"><Button variant="primary" disabled={unavailable.includes(selected.id)} onClick={()=>setCheckoutOpen(true)}>
      {unavailable.includes(selected.id)?'Unavailable':'Order now'}
    </Button></div>}
    {!checkoutOpen&&<>{["room","second_hand","other"].includes(selected.category)&&<>{inquiryError&&<p role="alert">{inquiryError}</p>}<textarea disabled={sendingInquiry} className="form-input" value={message} onChange={e=>setMessage(e.target.value)} aria-label="Message to the publisher" placeholder="Write a message to the publisher…" rows="4" maxLength={1000}/><div className="dash-action-row"><Button variant="primary" className="dash-primary" onClick={sendInquiry} disabled={sendingInquiry||!message.trim()}><Send size={16}/> Send enquiry & chat</Button></div></>}<div className="dash-action-row"><Button variant="secondary" className="outline-btn" onClick={()=>toggleSave(selected.id)}><Bookmark size={16}/> {saved.includes(selected.id)?'Saved':'Save item'}</Button></div></>}</>}{chat&&<div className="auth-message"><Phone size={14}/> {chat} <button type="button" className="chat-open-link" onClick={()=>onChatStarted?.()}>Open Chat</button></div>}</section></DialogOverlay>}
  {edit&&<DialogOverlay><section className="auth-modal"><Button variant="secondary" iconOnly aria-label="Close dialog" className="modal-close" onClick={()=>setEdit(null)}><X size={18}/></Button><div className="eyebrow"><Pencil size={14}/> EDIT LISTING</div><h2>Update your listing.</h2><p className="modal-copy">Editing keeps the existing publication and images intact.</p><label className="form-label">Category<select value={edit.category} onChange={e=>setEdit(x=>({...x,category:e.target.value}))}>{[['room','Room'],['furniture','Furniture'],['second_hand','Second-hand item'],['stationery','Stationery'],['other','Other']].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label className="form-label">Title<input value={edit.title} maxLength={120} onChange={e=>setEdit(x=>({...x,title:e.target.value}))}/></label><label className="form-label">Description<textarea value={edit.description} rows="4" onChange={e=>setEdit(x=>({...x,description:e.target.value}))}/></label><div className="role-grid"><label className="form-label">Price (₹)<input type="number" min="0" value={edit.price} onChange={e=>setEdit(x=>({...x,price:e.target.value}))}/></label><label className="form-label">Locality<input value={edit.locality} onChange={e=>setEdit(x=>({...x,locality:e.target.value}))}/></label></div><label className="form-label">City<input value={edit.city} onChange={e=>setEdit(x=>({...x,city:e.target.value}))}/></label><div className="dash-action-row"><Button variant="primary" className="auth-submit" onClick={saveEdit} disabled={savingEdit}>{savingEdit?'Saving…':'Save changes'}</Button><Button variant="secondary" className="outline-btn" onClick={()=>setEdit(null)}>Cancel</Button></div></section></DialogOverlay>}
 </section>;
}
