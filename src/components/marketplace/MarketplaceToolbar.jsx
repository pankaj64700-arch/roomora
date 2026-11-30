import React from 'react';
import SearchInput from '../ui/SearchInput';
import MarketplaceFilters from './MarketplaceFilters';

export default function MarketplaceToolbar({ query, onQueryChange, category, onCategoryChange, counts }) {
  return <div className="market-tools">
    <SearchInput value={query} onChange={onQueryChange} placeholder="Search items, area or city…" />
    <MarketplaceFilters value={category} onChange={onCategoryChange} counts={counts} />
  </div>;
}
