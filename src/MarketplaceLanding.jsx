import DialogOverlay from './components/ui/DialogOverlay';
import MarketplaceImage from './components/marketplace/MarketplaceImage';
import {formatMarketplacePrice} from './components/marketplace/marketplace';
import Button from './components/ui/Button';
import React, { useMemo, useState } from 'react';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import MarketplaceCard from './components/marketplace/MarketplaceCard';
import MarketplaceToolbar,{sortRows} from './components/marketplace/MarketplaceToolbar';
import ListingSkeleton from './components/marketplace/ListingSkeleton';
import { MARKETPLACE_CATEGORIES, groupMarketplaceItems } from './components/marketplace/marketplace';
import useMarketplaceItems from './hooks/useMarketplaceItems';
import './marketplace.css';

export default function MarketplaceLanding({ onOpenAuth,query,setQuery }) {
  const { items, loading, error, reload } = useMarketplaceItems(null);
  const [category, setCategory] = useState('all');
  const [sort,setSort]=useState('recent'),[preview,show]=useState(null);
  const grouped = useMemo(() => sortRows(groupMarketplaceItems(items, category, query),sort), [items, category, query,sort]);
  const counts = useMemo(() => {
    const matches = groupMarketplaceItems(items, 'all', query);
    return Object.fromEntries(MARKETPLACE_CATEGORIES.map(([key]) => [key, matches[key].length]));
  }, [items, query]);
  const visible = MARKETPLACE_CATEGORIES.filter(([key]) => grouped[key]?.length > 0);

  return <section className="student-market" id="marketplace" aria-labelledby="student-market-title">
    {preview&&<DialogOverlay onKeyDown={e=>{if(e.key==='Escape')show(null)}} onMouseDown={e=>{if(e.target===e.currentTarget)show(null)}}>
      <section className="auth-modal campus-preview" role="dialog" aria-modal="true" aria-labelledby="preview-title">
       <button className="modal-close" aria-label="Close preview" onClick={()=>show(null)}>×</button>
       <MarketplaceImage item={preview} alt={preview.title}/>
       <h2 id="preview-title">{preview.title}</h2>
       <strong>{formatMarketplacePrice(preview.price)}</strong>
       <p>{[preview.locality,preview.city].filter(Boolean).join(', ')}</p>
       <p>{preview.description}</p>
       <Button onClick={()=>{show(null);onOpenAuth()}}>{preview.category==='room'?'Sign in to enquire':['second_hand','other'].includes(preview.category)?'Sign in to chat or order':'Sign in to order'}</Button>
      </section>
    </DialogOverlay>}
    <header className="student-market-heading">
      <div><h2 id="student-market-title" tabIndex={-1}>Explore listings</h2><p>Rooms, furniture, stationery and second-hand essentials.</p></div>
      <Button variant="secondary" className="outline-btn" onClick={onOpenAuth}>Sign in to save <ArrowRight size={16} aria-hidden="true"/></Button>
    </header>
    <MarketplaceToolbar sort={sort} setSort={setSort} query={query} onQueryChange={setQuery} category={category} onCategoryChange={setCategory} counts={counts}/>
    {loading ? <ListingSkeleton/> : error ? <div className="student-empty">
      <p role="alert">We couldn’t load listings. Please try again.</p>
      <Button variant="secondary" className="outline-btn" onClick={reload}>Retry</Button>
    </div> : visible.length ? visible.map(([key, label]) => <section className="student-category" key={key} aria-label={label}>
      <h3>{label}</h3>
      <div className="student-listing-grid">
        {grouped[key].map(item => <MarketplaceCard key={item.id} item={item} onOpen={show}/>)}
      </div>
    </section>) : <div className="student-empty">
      <ShoppingBag size={22} aria-hidden="true"/>
      <p>{query || category !== 'all' ? 'No listings match your search.' : 'No published listings yet.'}</p>
      {(query || category !== 'all') && <Button variant="secondary" className="outline-btn" onClick={() => { setQuery(''); setCategory('all'); }}>Clear filters</Button>}
    </div>}
  </section>;
}
