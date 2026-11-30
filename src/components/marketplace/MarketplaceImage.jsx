import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';

export default function MarketplaceImage({ item, className = '', alt = '', ...props }) {
  const source = item?.image_url || item?.image_urls?.[0];
  const [failedSource, setFailedSource] = useState(null);
  if (!source || source === failedSource) {
    return <span className={`listing-image-missing ${className}`} aria-label="Listing photo unavailable">
      <ImageOff size={22} aria-hidden="true"/><span>No photo</span>
    </span>;
  }
  return <img {...props} className={className} src={source} alt={alt || item?.title || 'Marketplace item'}
    loading="lazy" onError={() => setFailedSource(source)}/>;
}
