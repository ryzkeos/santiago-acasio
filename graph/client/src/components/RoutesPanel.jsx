const vertexName = (id) => (id === 'YOU' ? 'You' : id);

// Every available route to the selected seller, shortest first. The shortest one is marked Recommended
// and is selected by default; picking another one redraws the highlighted route on the map.
export default function RoutesPanel({ seller, routes, selectedIndex, onSelect }) {
  return (
    <section className="card" aria-labelledby="routes-heading">
      <div className="card-head">
        <h2 id="routes-heading" className="section-heading">Available Routes</h2>
        {routes.length > 0 && (
          <span className="card-sub">{routes.length} {routes.length === 1 ? 'Route' : 'Routes'} To {seller.label}</span>
        )}
      </div>

      {routes.length === 0 ? (
        <p className="empty">Select a reachable seller to see every route to it.</p>
      ) : (
        <ol className="route-list">
          {routes.map((r, i) => (
            <li key={r.path.join('>')}>
              <label className={`route${i === selectedIndex ? ' route--selected' : ''}${r.recommended ? ' route--recommended' : ''}`}>
                <input
                  type="radio"
                  name="route"
                  aria-label={`Route ${i + 1}: ${r.path.map(vertexName).join(' to ')}`}
                  checked={i === selectedIndex}
                  onChange={() => onSelect(i)}
                />
                <span className="route-body">
                  <span className="route-title">
                    <span className="route-name">Route {i + 1}</span>
                    {r.recommended && <span className="recommended-pill">Recommended</span>}
                  </span>
                  <span className="mono small route-path">{r.path.map(vertexName).join(' → ')}</span>
                </span>
                <span className="result-km mono">{r.distanceKm.toFixed(1)}<span className="result-km-unit"> km</span></span>
              </label>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
