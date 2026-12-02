import Field from './Field.jsx';

export default function BuyerPanel({ filter, onFilter, pinning, onPin, onLocate, saved, onPick }) {
  return (
    <section aria-labelledby="buyer-heading" className="panel-form">
      <div className="panel-title-row">
        <h2 id="buyer-heading" className="panel-title">Find A Shop</h2>
      </div>
      <Field id="filter" label="Filter" optional value={filter} onChange={onFilter} />
      <div className="loc-stack">
        <button type="button" className="btn btn--primary btn--block" onClick={onLocate}>Real Time Location</button>
        <span className="or">or</span>
        <button type="button" className="btn btn--secondary btn--block" onClick={onPin}>{pinning ? 'Click The Map…' : 'Click The Map'}</button>
      </div>
      {saved.length > 0 && (
        <div className="saved-list">
          <h3 className="step-title">Saved Navigations</h3>
          {saved.map((s, i) => (
            <button type="button" key={i} className="btn btn--link saved-item" onClick={() => onPick(s.id)}>
              {s.name} · {s.km.toFixed(1)} km
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
