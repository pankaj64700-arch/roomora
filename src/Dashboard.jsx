import Orders from './Orders';
import Button from './components/ui/Button';
import DialogOverlay from './components/ui/DialogOverlay';
import RoommateExpensesPanel from './RoommateExpensesPanel';
import React,{useEffect,useMemo,useState} from 'react';
import {Activity,BarChart3,Bell,ChevronRight,Coins,Home,LayoutDashboard,LogOut,Menu,Package,ShoppingBag,Wallet,X,PlusCircle,UserRound,Save,MessageCircle} from 'lucide-react';
import {supabase} from './lib/supabase';
import ChatPanel from './ChatPanel'; import SubscriptionsPanel from './SubscriptionsPanel';
 import MarketplacePanel from './MarketplacePanel'; import MyListingsPanel from './MyListingsPanel'; import SavedItemsPanel from './SavedItemsPanel'; import SubscriptionManager from './SubscriptionManager'; import AdminAnalytics from './AdminAnalytics'; import DashboardWorkspacePanel from './components/dashboard/DashboardWorkspacePanel'; import TrustPage from './TrustPage';
import './dashboard.css';import './phonepe-subscriptions.css';import './mobile.css';import './marketplace-crud.css';import './components/dashboard/dashboard-workspace.css';import './mobile-commerce.css';import './dashboard-header.css';
const nav={admin:[['marketplace','Marketplace',ShoppingBag],['saved','Saved items',Package],['publish','Publish & my items',PlusCircle],['chat','Chat',MessageCircle],['subscriptions','Subscriptions',Wallet],['overview','Overview',LayoutDashboard],['users','Users',ShoppingBag],['rooms','Rooms',Home],['analytics','Analytics',BarChart3],['history','Subscription history',Activity],['tokens','Tokens',Coins]],owner:[['marketplace','Marketplace',ShoppingBag],['saved','Saved items',Package],['publish','Publish & my items',PlusCircle],['chat','Chat',MessageCircle],['subscriptions','Subscriptions',Wallet],['overview','Overview',LayoutDashboard],['rooms','My rooms',Home],['activity','My activity',Activity],],shop:[['marketplace','Marketplace',ShoppingBag],['saved','Saved items',Package],['publish','Publish & my items',PlusCircle],['chat','Chat',MessageCircle],['subscriptions','Subscriptions',Wallet],['overview','Overview',LayoutDashboard],['products','Products',Package],['rooms','Rooms',Home],['activity','My activity',Activity]],tenant:[['marketplace','Marketplace',ShoppingBag],['saved','Saved items',Package],['publish','Publish & my items',PlusCircle],['chat','Chat',MessageCircle],['subscriptions','Subscriptions',Wallet],['overview','Overview',LayoutDashboard],['activity','My activity',Activity],['contacts','Contacts',Bell]]};Object.values(nav).forEach(items=>items.splice(1,0,['alerts','Notifications',Bell],['inquiries','Inquiries',MessageCircle],['expenses','Roommate expenses',Coins],['orders','Orders',Package]));
function Empty({icon:Icon,title,text}){return <div className="dash-empty"><div className="dash-empty-icon"><Icon size={20}/></div><b>{title}</b><span>{text}</span></div>}
function DashboardToastHost(){const[toast,setToast]=useState(null);useEffect(()=>{const show=e=>{const d=e?.detail||{};setToast({type:['success','error','warning','info'].includes(d.type)?d.type:'info',title:d.title||'',message:d.message||'Please try again.'});window.clearTimeout(window.__roomoraDashboardToastTimer);window.__roomoraDashboardToastTimer=window.setTimeout(()=>setToast(null),5200)};window.addEventListener('roomora:toast',show);return()=>{window.removeEventListener('roomora:toast',show);window.clearTimeout(window.__roomoraDashboardToastTimer)}},[]);if(!toast)return null;return <div className={'roomora-toast roomora-toast-'+toast.type} role={toast.type==='error'?'alert':'status'} aria-live="polite"><span className="roomora-toast-symbol">{toast.type==='success'?'✓':toast.type==='error'?'!':toast.type==='warning'?'⚠':'i'}</span><div><strong>{toast.title||(toast.type==='success'?'Success':toast.type==='error'?'Something went wrong':toast.type==='warning'?'Please note':'RoomOra')}</strong><p>{toast.message}</p></div><button type="button" aria-label="Dismiss notification" onClick={()=>setToast(null)}>×</button></div>}
function useAlerts(userId) {
 const [alerts,setAlerts]=useState([]);
 const [failed,setFailed]=useState(false);
 const [version,refresh]=React.useReducer(n=>n+1,0);
 useEffect(()=>{
  let live=true,timer;
  async function poll(){
   try {
    const {data,error}=await supabase.from('roomora_alerts').select('id,label,destination,thread,created_at')
     .eq('recipient',userId).eq('seen',false).order('created_at',{ascending:false}).limit(50);
    if(error) throw error;
    if(live){setAlerts(data);setFailed(false)}
   } catch {if(live)setFailed(true)}
   finally {if(live)timer=setTimeout(poll,20000)}
  }
  poll();
  return ()=>{live=false;clearTimeout(timer)};
 },[userId,version]);
 async function seen(ids){
  const {error}=await supabase.from('roomora_alerts').update({seen:true}).eq('recipient',userId).in('id',ids);
  if(error)setFailed(true);else refresh();
 }
 return {alerts,failed,seen,refresh};
}

export default function Dashboard({user,profile,onSignOut,onProfileUpdated}){
 const admin=profile?.is_admin===true||user?.email?.toLowerCase()==='roomora1910@gmail.com';const role=admin?'admin':profile?.is_shop?'shop':profile?.is_owner?'owner':'tenant';
 const {alerts,failed,seen,refresh:reloadAlerts}=useAlerts(user.id);
 const [thread,setThread]=useState(null);
 const initialView=new URLSearchParams(window.location.search).get('view');const[active,setActive]=useState(()=>nav[role].some(([k])=>k===initialView)?initialView:'marketplace'),[mobileOpen,setMobileOpen]=useState(false),[rooms,setRooms]=useState([]),[plans,setPlans]=useState([]),[tokens,setTokens]=useState(0),[transactions,setTransactions]=useState([]),[count,setCount]=useState(0),[profileOpen,setProfileOpen]=useState(false),[profileForm,setProfileForm]=useState({display_name:profile?.display_name||'',contact_email:profile?.contact_email||user?.email||'',contact_phone:profile?.contact_phone||profile?.phone||'',contact_address:profile?.contact_address||''}),[profileSaving,setProfileSaving]=useState(false),[profileNotice,setProfileNotice]=useState(''),[trustPage,setTrustPage]=useState(null);
 const refresh=async()=>{const base=[supabase.from('marketplace_items').select('*').eq('category','room').order('created_at',{ascending:false}).limit(50),supabase.from('subscription_plans').select('*').order('monthly_price'),supabase.rpc('get_my_token_balance'),supabase.from('token_transactions').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(20)];if(admin)base.push(supabase.from('marketplace_items').select('*',{count:'exact',head:true}).eq('status','published').gt('expires_at',new Date().toISOString()));const[r,p,t,tx,c]=await Promise.all(base);if(!r.error)setRooms(r.data||[]);if(!p.error)setPlans(p.data||[]);if(!t.error)setTokens(Number(t.data||0));if(!tx.error)setTransactions(tx.data||[]);if(c&&!c.error)setCount(c.count||0)};
 useEffect(()=>{refresh()},[user?.id,admin]);
 useEffect(()=>{const onPop=()=>{const view=new URLSearchParams(window.location.search).get('view');setThread(null);setActive(nav[role].some(([k])=>k===view)?view:'marketplace');setMobileOpen(false)};window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[role]);
 useEffect(()=>{setProfileForm({display_name:profile?.display_name||'',contact_email:profile?.contact_email||user?.email||'',contact_phone:profile?.contact_phone||profile?.phone||'',contact_address:profile?.contact_address||''})},[profile,user?.email]);
 const mine=useMemo(()=>rooms.filter(x=>x.user_id===user.id),[rooms,user.id]);
 const go=(k,id=null)=>{setThread(id);if(k==="alerts")reloadAlerts();if(k===active){setMobileOpen(false);return};window.history.pushState({dashboardView:k},'',`${window.location.pathname}?view=${encodeURIComponent(k)}`);setActive(k);setMobileOpen(false);window.scrollTo({top:0,behavior:'smooth'})};
 const title=active==="alerts"?"Notifications":active==='expenses'?'Roommate expenses':active==='marketplace'?'RoomOra Marketplace':active==='publish'?'Publish & my items':active==='saved'?'Saved items':active==='overview'?'Overview':active==='rooms'?(admin?'Rooms':'My rooms'):active==='activity'?'My activity':active==='users'?'Users':active==='products'?'Products':active==='orders'?'Orders':active==='inquiries'?'Inquiries':active==='contacts'?'Contacts':active==='subscriptions'?'Subscriptions':active==='analytics'?'Analytics':active==='history'?'Subscription history':active==='tokens'?'Tokens':'RoomOra';
 const infoRef=React.useRef(null);
 const openInfo=page=>{if(infoRef.current)infoRef.current.open=false;setMobileOpen(false);setTrustPage(page)};
 useEffect(()=>{
  const close=e=>{if(infoRef.current&&!infoRef.current.contains(e.target))infoRef.current.open=false};
  const escape=e=>{if(e.key==='Escape'){setMobileOpen(false);if(infoRef.current)infoRef.current.open=false}};
  const screen=window.matchMedia('(min-width:801px)');
  const resize=()=>setMobileOpen(false);
  screen.addEventListener('change',resize);
  document.addEventListener('pointerdown',close);document.addEventListener('keydown',escape);
  return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',escape);screen.removeEventListener('change',resize)};
 },[]);
 const mobileNav=[['marketplace','Home',ShoppingBag],['saved','Saved',Package],['orders','Orders',Package],['chat','Chat',MessageCircle],['menu','Menu',Menu]];
 const saveProfile=async()=>{setProfileSaving(true);setProfileNotice('');const {data,error}=await supabase.from('profiles').update({display_name:profileForm.display_name.trim(),contact_email:profileForm.contact_email.trim(),contact_phone:profileForm.contact_phone.trim(),contact_address:profileForm.contact_address.trim(),updated_at:new Date().toISOString()}).eq('id',user.id).select().single();setProfileSaving(false);if(error){setProfileNotice(error.message);return}onProfileUpdated?.(data);setProfileOpen(false);window.dispatchEvent(new CustomEvent('roomora:toast',{detail:{type:'success',title:'Profile details saved.'}}))};
 return <div className="dashboard-shell"><DashboardToastHost/>
 <header className="ro-navbar">
  <div className="ro-bar-inner" style={{'--cols':Math.ceil(nav[role].length/2)}}>
   <div className="ro-bar-head">
    <div className="ro-wordmark"><span className="brand-mark">R</span>RoomOra</div>
    <h1>{active==='marketplace'?'Marketplace':title}</h1>
    <div className="ro-account">
     <button onClick={()=>{setProfileNotice('');setProfileOpen(true)}}><UserRound size={17}/>Profile</button>
     <details ref={infoRef}><summary>About & legal</summary><div><button onClick={()=>openInfo("about")}>About RoomOra</button><button onClick={()=>openInfo("owner")}>Owner &amp; responsibility</button><button onClick={()=>openInfo("developer")}>Developer</button><button onClick={()=>openInfo("terms")}>Terms &amp; Conditions</button><button onClick={()=>openInfo("privacy")}>Privacy notice</button></div></details>
     <button onClick={onSignOut}><LogOut size={17}/>Sign out</button>
    </div>
   </div>
   <nav aria-label="Account navigation">
    {nav[role].map(([k,label,Icon])=><button key={k} aria-current={active===k?'page':undefined} onClick={()=>go(k)}>
      <Icon size={17} aria-hidden="true"/><span>{{alerts:'Alerts',publish:'My listings',expenses:'Expenses',history:'Plan history',saved:'Saved'}[k]||label}</span>
      {k==='alerts'&&(failed||alerts.length>0)&&<b>{failed?'!':alerts.length===50?'50+':alerts.length}</b>}
    </button>)}
   </nav>
  </div>
 </header><aside aria-label="Mobile menu" className={mobileOpen?'dash-sidebar open':'dash-sidebar'}><div className="dash-brand"><span className="brand-mark">R</span><span>Room<span>Ora</span></span><button className="dash-close" aria-label="Close navigation" onClick={()=>setMobileOpen(false)}><X size={18}/></button></div><div className="dash-profile"><div className="dash-avatar">{(profile?.display_name||user?.email||'R').slice(0,1).toUpperCase()}</div><div><b>{profile?.display_name||'RoomOra user'}</b><span>{admin?'Administrator':role}</span></div></div><nav className="dash-nav" aria-label="Dashboard">{nav[role].map(([k,label,Icon])=><button key={k} aria-current={k===active?'page':undefined} className={active===k?'active':''} onClick={()=>go(k)}><Icon size={17}/><span>{label}{k==='alerts'&&(failed?' (!)':alerts.length?' ('+alerts.length+(alerts.length===50?'+':'')+')':'')}</span><ChevronRight size={14}/></button>)}</nav><nav className="dash-policy-links" aria-label="Trust and legal"><span>TRUST &amp; LEGAL</span><button onClick={()=>openInfo("about")}>About RoomOra</button><button onClick={()=>openInfo("owner")}>Owner &amp; responsibility</button><button onClick={()=>openInfo("developer")}>Developer</button><button onClick={()=>openInfo("terms")}>Terms &amp; Conditions</button><button onClick={()=>openInfo("privacy")}>Privacy notice</button></nav><button className="dash-signout" onClick={onSignOut}><LogOut size={17}/> Sign out</button></aside>{mobileOpen&&<button className="dash-overlay" aria-label="Dismiss navigation" onClick={()=>setMobileOpen(false)}/>}<main className="dash-main"><header className="dash-top"><button className="dash-profile-btn" title="Profile and contact details" aria-label="Profile and contact details" onClick={()=>{setProfileNotice('');setProfileOpen(true)}}><UserRound size={18}/></button><div className="dash-top-left"><div><span className="dash-kicker">ROOMORA {role.toUpperCase()}</span><h1>{title}</h1></div></div>
 <div className="campus-shortcuts"><button aria-label="Publish listing" onClick={()=>go('publish')}><PlusCircle size={20}/><span>Publish</span></button>
 <button aria-label={'Notifications, '+alerts.length+' unread'} onClick={()=>go('alerts')}><Bell size={19}/>{!!alerts.length&&<b>{alerts.length===50?'50+':alerts.length}</b>}</button></div></header><section className="dash-content">
 {active==='alerts'&&<section className="dash-panel campus-alerts">
 <h3>Unread notifications</h3>
 <Button onClick={reloadAlerts}>Refresh</Button>
 {failed&&<p role="alert">Could not sync notifications. Try refreshing.</p>}
 {!failed&&!alerts.length&&<p>You're all caught up.</p>}
 {!!alerts.length&&<Button onClick={()=>seen(alerts.map(a=>a.id))}>Mark displayed as read</Button>}
 {alerts.map(a=><p key={a.id}><Button variant="secondary" onClick={()=>{seen([a.id]);go(a.destination==='bookings'?'orders':a.destination,a.thread)}}>{a.label} · {new Date(a.created_at).toLocaleString('en-IN')}</Button></p>)}
 </section>}
 {active==='orders'&&<Orders key={user.id+(thread||'')} focusId={thread} shop={role==='shop'} user={user}/>}
 {active==='expenses'&&<RoommateExpensesPanel key={user.id} user={user}/>}
 {active==='marketplace'&&<MarketplacePanel initialItem={typeof thread==="object"?thread:null} onTrack={id=>go("orders",id)} user={user} profile={profile} onChatStarted={id=>go('chat',id)}/>} {active==='chat'&&<ChatPanel key={thread||user.id} initialThread={thread} user={user}/>} {active==='subscriptions'&&!admin&&<SubscriptionsPanel plans={plans} tokenBalance={tokens} onRefresh={refresh}/>}  {active==='saved'&&<SavedItemsPanel onOpen={item=>go("marketplace",item)} user={user}/>} {active==='publish'&&<MyListingsPanel user={user} tokenBalance={tokens} onCreated={refresh}/>} 
 {active==='overview'&&<section className="dash-panel dash-reveal"><div className="dash-panel-head"><div><span>{admin?'ADMIN':'WORKSPACE'}</span><h3>Overview</h3></div><LayoutDashboard size={18}/></div>{admin?<div className="admin-grid"><div><strong>{count}</strong><span>Published marketplace items</span></div><div><strong>{rooms.length}</strong><span>Room listings</span></div><div><strong>{plans.filter(x=>x.active).length}</strong><span>Active plans</span></div></div>:<Empty icon={ShoppingBag} title="Marketplace first" text="Browse the marketplace, manage your listings, or review saved items."/>}</section>}
 {active==='activity'&&<section className="dash-panel dash-reveal"><div className="dash-panel-head"><div><span>PRIVATE TO YOU</span><h3>My activity</h3></div><Activity size={18}/></div><div className="dash-stats"><article className="dash-stat"><div className="dash-stat-icon"><Coins size={18}/></div><div><span>Token balance</span><strong>{tokens}</strong><small>5 tokens / item</small></div></article><article className="dash-stat"><div className="dash-stat-icon"><Home size={18}/></div><div><span>My rooms</span><strong>{mine.length}</strong><small>Your room listings</small></div></article></div>{transactions.length?transactions.map(t=><div className="dash-row" key={t.id}><div className="row-icon"><Coins size={16}/></div><div><b>{t.transaction_type}</b><span>{t.description}</span></div><strong>{t.amount>0?'+':''}{t.amount}</strong></div>):<Empty icon={Activity} title="No recent activity" text="Your token activity will appear here."/>}</section>}
 {active==='rooms'&&<section className="dash-panel dash-reveal"><div className="dash-panel-head"><div><span>ROOMS</span><h3>{admin?'All rooms':'My rooms'}</h3></div>{role==='owner'&&<Button variant="primary" onClick={()=>go('publish')}>Publish room</Button>}<Home size={18}/></div>{(admin?rooms:mine).length?(admin?rooms:mine).map(r=><div className="dash-row" key={r.id}><div className="row-icon"><Home size={16}/></div><div><b>{r.title}</b><span>{r.locality}, {r.city} · {r.status}</span></div><strong>₹{Number(r.price).toLocaleString('en-IN')}</strong></div>):<Empty icon={Home} title="No rooms yet" text="Room listings will appear here."/>}</section>}
 {['users','products','inquiries','contacts'].includes(active)&&<DashboardWorkspacePanel kind={active} user={user} admin={admin}/>} 
 {active==='subscriptions'&&admin&&<section className="dash-panel"><div className="dash-panel-head"><div><span>ADMIN</span><h3>Subscription plans</h3></div><Wallet size={18}/></div><SubscriptionManager plans={plans.filter(x=>['basic','premium'].includes(x.name.toLowerCase()))} onUpdated={refresh}/></section>}{active==='analytics'&&admin&&<AdminAnalytics/>}{active==='history'&&admin&&<AdminAnalytics historyOnly/>}{active==='tokens'&&admin&&<section className="dash-panel"><div className="dash-panel-head"><div><span>ADMIN</span><h3>Token activity</h3></div><Coins size={18}/></div>{transactions.map(t=><div className="dash-row" key={t.id}><div><b>{t.transaction_type}</b><span>{t.description}</span></div><strong>{t.amount}</strong></div>)}</section>}
 </section></main><nav className="mobile-bottom-nav" aria-label="Mobile navigation">{mobileNav.map(([k,label,Icon])=><button key={k} aria-current={k===active?'page':undefined} className={(k===active||(k==='menu'&&mobileOpen))?'active':''} onClick={()=>k==='menu'?setMobileOpen(v=>!v):k==='profile'?setProfileOpen(true):k==='publish'?go('publish'):go(k)}><Icon size={20}/><span>{label}</span></button>)}</nav>{profileOpen&&<DialogOverlay onMouseDown={e=>e.target===e.currentTarget&&setProfileOpen(false)}><section className="auth-modal profile-modal"><Button variant="secondary" iconOnly aria-label="Close dialog" className="modal-close" onClick={()=>setProfileOpen(false)}><X size={18}/></Button><div className="eyebrow"><UserRound size={14}/> PROFILE</div><h2>Your contact details</h2><p className="modal-copy">These details help buyers and sellers contact each other when shopping on RoomOra.</p><label className="form-label">Display name<input value={profileForm.display_name} maxLength={80} onChange={e=>setProfileForm(x=>({...x,display_name:e.target.value}))}/></label><label className="form-label">Contact email<input type="email" value={profileForm.contact_email} maxLength={160} onChange={e=>setProfileForm(x=>({...x,contact_email:e.target.value}))}/></label><label className="form-label">Phone number<input type="tel" value={profileForm.contact_phone} maxLength={30} onChange={e=>setProfileForm(x=>({...x,contact_phone:e.target.value}))}/></label><label className="form-label">Contact address / area<textarea rows="3" value={profileForm.contact_address} maxLength={250} onChange={e=>setProfileForm(x=>({...x,contact_address:e.target.value}))}/></label>{profileNotice&&<div className="auth-message">{profileNotice}</div>}<Button variant="primary" className="auth-submit" onClick={saveProfile} disabled={profileSaving}><Save size={15}/> {profileSaving?'Saving…':'Save profile'}</Button></section></DialogOverlay>}{trustPage&&<TrustPage page={trustPage} onClose={()=>setTrustPage(null)}/>}</div>
}
