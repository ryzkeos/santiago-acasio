export default function ResultsTable({ rows, located, selectedId, onSelect, onSave, canSave }) {
  const first = rows.find((r) => r.line)?.id;
  return (
    <section className="card" aria-labelledby="results-heading">
      <div className="card-head">
        <h2 id="results-heading" className="section-heading">Results</h2>
        <span className="card-sub">{rows.length} {rows.length === 1 ? 'Shop' : 'Shops'}</span>
        <button type="button" className="btn btn--primary btn--push" onClick={onSave} disabled={!canSave}>Save Navigation</button>
      </div>
      {rows.length === 0 ? (
        <p className="empty">No shops.</p>
      ) : (
        <ol className="result-list">
          {rows.map((r) => {
            const off = located && !r.line;
            return (
              <li key={r.id}>
                <label className={`result${off ? ' result--unreachable' : r.id === selectedId ? ' result--nearest' : ''}`}>
                  <input type="radio" name="shop" aria-label={`Select ${r.name}`} checked={selectedId === r.id} disabled={!r.line} onChange={() => onSelect(r.id)} />
                  <span className="result-body">
                    <span className="result-title">
                      <span className="seller-name">{r.name}</span>
                      {r.id === first && <span className="nearest-pill">Nearest</span>}
                    </span>
                  </span>
                  {r.km != null ? (
                    <span className="result-km mono">{r.km.toFixed(1)}<span className="result-km-unit"> km</span></span>
                  ) : off ? (
                    <span className="result-unreachable">Unreachable</span>
                  ) : null}
                </label>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
