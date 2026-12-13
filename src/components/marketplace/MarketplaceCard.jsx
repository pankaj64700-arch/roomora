import Button from '../ui/Button';
import React from 'react';
import {Bookmark,MapPin,Pencil,Trash2} from 'lucide-react';
import MarketplaceImage from './MarketplaceImage';
import {formatMarketplacePrice,categoryLabel} from './marketplace';

export default function MarketplaceCard({item,onOpen,onSave,saved=false,owner=false,onEdit,onDelete}) {
 const open=()=>onOpen?.(item);
 const published = item.published_at && new Date(item.published_at);
 const publishedLabel = published && !Number.isNaN(published.getTime())
   ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(published)
   : null;
 return <article className="market-image-card ui-interactive">
  <button type="button" className="market-card-open" onClick={owner?()=>onEdit?.(item):open} aria-label={`${owner?"Edit":"View details for"} ${item.title}`}>
   <div className="market-image-card-media">
    <MarketplaceImage item={item} alt={item.title}/>
    <span className="market-card-category">{categoryLabel(item.category)}</span>
   </div>
   <div className="market-image-card-info">
    <strong>{item.title}</strong>
    <span>{formatMarketplacePrice(item.price)}</span>
    {(item.locality||item.city)&&<small><MapPin size={11}/>{[item.locality,item.city].filter(Boolean).join(', ')}</small>}
    {publishedLabel&&<time dateTime={item.published_at}>Posted {publishedLabel}</time>}
   </div>
  </button>
  {(onSave||owner)&&<div className="market-card-actions">
   {onSave&&<Button variant="secondary" type="button" className={`market-save ${saved?'saved':''}`} aria-pressed={saved} onClick={()=>onSave(item.id)}><Bookmark size={16} fill={saved?"currentColor":"none"}/>{saved?'Saved':'Save'}</Button>}
   {owner&&onEdit&&<Button variant="secondary" type="button" className="market-save" onClick={()=>onEdit(item)}><Pencil size={13}/>Edit</Button>}
   {owner&&onDelete&&<Button variant="danger" type="button" className="market-save danger" onClick={()=>onDelete(item)}><Trash2 size={13}/>Delete</Button>}
  </div>}
 </article>;
}