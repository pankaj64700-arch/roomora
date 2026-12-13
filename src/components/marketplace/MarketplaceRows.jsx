import React from 'react';
import MarketplaceCard from './MarketplaceCard';

export default function ListingGrid({items,saved=[],onSelect,onSave}) {
 return <div className="student-listing-grid">
  {items.map(item=><MarketplaceCard key={item.id} item={item} saved={saved.includes(item.id)}
   onOpen={onSelect} onSave={onSave}/>)}
 </div>;
}