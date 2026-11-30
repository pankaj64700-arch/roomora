import React from 'react';

export default function ListingSkeleton() {
  return <div role="status" aria-label="Loading listings">
    <div className="student-listing-grid" aria-hidden="true">
      {[0, 1, 2, 3].map(index => <div className="listing-placeholder" key={index}>
        <div/><span/><span/>
      </div>)}
    </div>
  </div>;
}
