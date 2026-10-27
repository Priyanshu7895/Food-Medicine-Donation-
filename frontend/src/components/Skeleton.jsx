// Placeholder shapes shown while data loads.
export function CardSkeletons({ count = 6 }) {
  return (
    <div className="row g-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div className="col-sm-6 col-lg-4" key={i}>
          <div className="card skeleton-card">
            <div className="skeleton skeleton-img" />
            <div className="p-3">
              <div className="skeleton skeleton-line w-75" />
              <div className="skeleton skeleton-line w-50" />
              <div className="skeleton skeleton-line w-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function RowSkeletons({ count = 4 }) {
  return (
    <div className="card p-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div className="skeleton skeleton-row" key={i} />
      ))}
    </div>
  );
}
