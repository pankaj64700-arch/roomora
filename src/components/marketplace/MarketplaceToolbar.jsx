import React from 'react';
import SearchInput from '../ui/SearchInput';
import {LayoutGrid,Home,Armchair,BookOpen,Recycle} from 'lucide-react';
const categories=[['all','All',LayoutGrid],['room','Rooms',Home],['furniture','Furniture',Armchair],['stationery','Stationery',BookOpen],['second_hand','Second-hand',Recycle]];
import {normalizedCategory,matchesMarketplaceSearch} from './marketplace';

export function findListings(items,category,query,sort){
 const matches=items.filter(item=>(category==='all'||normalizedCategory(item.category)===category)
   && matchesMarketplaceSearch(item,query));
 const time=item=>Date.parse(item.published_at||item.created_at)||0;
 return matches.sort((a,b)=>sort==='recent'?time(b)-time(a):(a.price-b.price)*(sort==='low'?1:-1));
}
export default function MarketplaceToolbar({query,onQueryChange,category,onCategoryChange,sort,setSort}){
 return <div className="campus-tools">
  <SearchInput value={query} onChange={onQueryChange} placeholder="Search by item, area or city"/>
  <select aria-label="Sort listings" value={sort} onChange={e=>setSort(e.target.value)}>
   <option value="recent">Newest first</option><option value="low">Lowest price</option><option value="high">Highest price</option>
  </select>
  <div role="group" aria-label="Categories">{categories.map(([key,label,Icon])=>
   <button key={key} type="button" aria-pressed={category===key} onClick={()=>onCategoryChange(key)}><Icon aria-hidden="true" size={17}/>{label}</button>)}</div>
 </div>
}