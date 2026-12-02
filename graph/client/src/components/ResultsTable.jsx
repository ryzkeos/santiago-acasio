const vertexName = (id) => (id === 'YOU' ? 'You' : id);

export default function ResultsTable({ search, selectedSellerId, onSelect, onSave, busy }) {
  const rows = search ? [...search.results, ...search.unreachable] : [];
  const nearestId = search?.nearest?.sellerId ?? null;

  return (
    <section className="card" aria-labelledby="results-heading">
      <div className="card-head">
        <h2 id="results-heading" className="section-heading">Results</h2>
        {search && (
          <span className="card-sub">{search.results.length} reachable · {search.unreachable.length} unreachable</span>
        )}
        <button type="button" className="btn btn--primary btn--push" onClick={onSave} disabled={busy}>Save result</button>
      </div>

      {rows.length === 0 ? (
        <p className="empty">
          {search ? 'No matching sellers.' : 'Enter a comic title, pin your location, then click Find sellers.'}
        </p>
      ) : (
        <ol className="result-list">
          {rows.map((r) => {
            const nearest = r.sellerId === nearestId;
            const cls = !r.reachable ? ' result--unreachable' : nearest ? ' result--nearest' : '';
            return (
              <li key={r.sellerId}>
                <label className={`result${cls}`}>
                  <input
                    type="radio"
                    name="seller"
                    aria-label={`Select ${r.businessName}`}
                    checked={selectedSellerId === r.sellerId}
                    disabled={!r.reachable}
                    onChange={() => onSelect(r.sellerId)}
                  />
                  <span className="result-body">
                    <span className="result-title">
                      <span className="seller-name">{r.businessName}</span>
                      <span className="mono small result-label">{r.label}</span>
                      {nearest && <span className="nearest-pill">Nearest</span>}
                    </span>
                    <span className="result-sub">
                      <span className="result-matches">
                        {r.matches.map((m) => `${m.title} · ₱${m.price}`).join('  ·  ')}
                      </span>
                      {r.reachable && <span className="mono small result-path">{r.path.map(vertexName).join(' → ')}</span>}
                    </span>
                  </span>
                  {r.reachable ? (
                    <span className="result-km mono">{r.distanceKm.toFixed(1)}<span className="result-km-unit"> km</span></span>
                  ) : (
                    <span className="result-unreachable">Unreachable</span>
                  )}
                </label>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
