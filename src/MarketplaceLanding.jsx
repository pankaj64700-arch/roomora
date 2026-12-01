import Button from './components/ui/Button';
import React, { useMemo, useState } from 'react';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import MarketplaceCard from './components/marketplace/MarketplaceCard';
import MarketplaceToolbar from './components/marketplace/MarketplaceToolbar';
import ListingSkeleton from './components/marketplace/ListingSkeleton';
import { MARKETPLACE_CATEGORIES, groupMarketplaceItems } from './components/marketplace/marketplace';
import useMarketplaceItems from './hooks/useMarketplaceItems';
import './marketplace.css';

export default function MarketplaceLanding({ onOpenAuth }) {
  const { items, loading, error, reload } = useMarketplaceItems(null);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const grouped = useMemo(() => groupMarketplaceItems(items, category, query), [items, category, query]);
  const counts = useMemo(() => {
    const matches = groupMarketplaceItems(items, 'all', query);
    return Object.fromEntries(MARKETPLACE_CATEGORIES.map(([key]) => [key, matches[key].length]));
  }, [items, query]);
  const visible = MARKETPLACE_CATEGORIES.filter(([key]) => grouped[key]?.length > 0);

  return <section className="student-market" id="marketplace" aria-labelledby="student-market-title">
    <header className="student-market-heading">
      <div><h2 id="student-market-title">The student marketplace</h2><p>Rooms, furniture, stationery and second-hand essentials.</p></div>
      <Button variant="secondary" className="outline-btn" onClick={onOpenAuth}>Sign in for details <ArrowRight size={16} aria-hidden="true"/></Button>
    </header>
    <MarketplaceToolbar query={query} onQueryChange={setQuery} category={category} onCategoryChange={setCategory} counts={counts}/>
    {loading ? <ListingSkeleton/> : error ? <div className="student-empty">
      <p role="alert">We couldn’t load listings. Please try again.</p>
      <Button variant="secondary" className="outline-btn" onClick={reload}>Retry</Button>
    </div> : visible.length ? visible.map(([key, label]) => <section className="student-category" key={key} aria-label={label}>
      <h3>{label}</h3>
      <div className="student-listing-grid">
        {grouped[key].map(item => <MarketplaceCard key={item.id} item={item} onOpen={onOpenAuth}/>)}
      </div>
    </section>) : <div className="student-empty">
      <ShoppingBag size={22} aria-hidden="true"/>
      <p>{query || category !== 'all' ? 'No listings match your search.' : 'No published listings yet.'}</p>
      {(query || category !== 'all') && <Button variant="secondary" className="outline-btn" onClick={() => { setQuery(''); setCategory('all'); }}>Clear filters</Button>}
    </div>}
  </section>;
}
