import React from 'react';
import SearchInput from '../ui/SearchInput';
import {LayoutGrid,Home,Armchair,BookOpen,Recycle} from 'lucide-react';
const categories=[['all','All',LayoutGrid],['room','Rooms',Home],['furniture','Furniture',Armchair],['stationery','Stationery',BookOpen],['second_hand','Second-hand',Recycle]];
export function sortRows(rows,sort){
 return Object.fromEntries(Object.entries(rows).map(([k,list])=>[k,sort==='recent'?list:[...list].sort((a,b)=>(a.price-b.price)*(sort==='low'?1:-1))]));
}
export default function MarketplaceToolbar({query,onQueryChange,category,onCategoryChange,sort,setSort}){
 return <div className="campus-tools">
  <SearchInput value={query} onChange={onQueryChange} placeholder="Search by item, area or city"/>
  <select aria-label="Sort listings within categories" value={sort} onChange={e=>setSort(e.target.value)}>
   <option value="recent">Newest first</option><option value="low">Lowest price</option><option value="high">Highest price</option>
  </select>
  <div role="group" aria-label="Categories">{categories.map(([key,label,Icon])=>
   <button key={key} type="button" aria-pressed={category===key} onClick={()=>onCategoryChange(key)}><Icon aria-hidden="true" size={17}/>{label}</button>)}</div>
 </div>
}