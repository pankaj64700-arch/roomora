import React,{useEffect,useRef,useState} from 'react';
import {ChevronDown,UserRound,Info,LogOut,ShoppingBag} from 'lucide-react';
import './account-nav.css';

const groups=[
 ['Chat & Subscription',['chat','subscriptions','history','tokens']],
 ['Orders & Expenses',['expenses','orders','saved','publish','products']],
 ['Alert & Enquiries',['alerts','inquiries','analytics','overview','activity']],
 ['Profile & Sign Out',['profile','legal','logout','rooms','contacts','users']]
];
const labels={subscriptions:'Subscription',history:'Plan history',expenses:'Expenses',saved:'Saved',publish:'My listings',alerts:'Alerts',inquiries:'Enquiries',rooms:'Rooms'};
const legal=[['about','About RoomOra'],['owner','Owner & responsibility'],['developer','Developer'],['terms','Terms & Conditions'],['privacy','Privacy notice']];

export default function AccountNav({routes,active,go,profile,signOut,info,unread,mobile=false}){
 const [open,setOpen]=useState(null);
 const [more,setMore]=useState(false);
 const root=useRef(null);
 const items=new Map(routes.map(([key,label,Icon])=>[key,[labels[key]||label,Icon]]));
 items.set('profile',['Profile',UserRound]);
 items.set('legal',['About & legal',Info]);
 items.set('logout',['Sign out',LogOut]);
 function close(){setOpen(null);setMore(false)}
 useEffect(()=>{
  if(open===null)return;
  const outside=e=>{if(!root.current?.contains(e.target))close()};
  document.addEventListener('pointerdown',outside);
  document.addEventListener('focusin',outside);
  return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside)};
 },[open]);
 function select(key){
  if(key==='legal'){setMore(v=>!v);return}
  close();
  if(key==='profile')profile();
  else if(key==='logout')signOut();
  else go(key);
 }
 const prefix=mobile?'drawer':'desktop';
 return <nav className="account-groups" ref={root} aria-label="Account navigation"
  onKeyDown={e=>{
   if(e.key==='Escape'&&open!==null){
    e.preventDefault();e.stopPropagation();
    root.current.querySelector('[aria-controls="'+prefix+'-'+open+'"]')?.focus();
    close();
   }
  }}>
  <button className="group-main" aria-current={active==='marketplace'?'page':undefined} onClick={()=>select('marketplace')}><ShoppingBag size={17}/>Marketplace</button>
  {groups.map(([label,keys],i)=>{
   const expanded=open===i;
   const id=prefix+'-'+i;
   return <div className="account-group" key={label}>
    <button type="button" className={'group-main'+(keys.includes(active)?' selected':'')} aria-expanded={expanded} aria-controls={id}
     onClick={()=>{setMore(false);setOpen(expanded?null:i)}}>
     {label}<ChevronDown size={16} aria-hidden="true"/>
     {i===2&&!!unread&&<b aria-label={unread+' unread alerts'}>{unread}</b>}
    </button>
    <div className="group-options" id={id} hidden={!expanded}>
     {keys.filter(key=>items.has(key)).map(key=>{
      const [name,Icon]=items.get(key);
      return <React.Fragment key={key}>
       <button className={'option-'+key} aria-current={key===active?'page':undefined}
        aria-expanded={key==='legal'?more:undefined} onClick={()=>select(key)}>
        <Icon aria-hidden="true" size={17}/>{name}{key==='legal'&&<ChevronDown size={15}/>}
       </button>
       {key==='legal'&&more&&<div className="legal-choices">{legal.map(([page,title])=>
        <button key={page} onClick={()=>{close();info(page)}}>{title}</button>)}</div>}
      </React.Fragment>
     })}
    </div>
   </div>
  })}
 </nav>
}
