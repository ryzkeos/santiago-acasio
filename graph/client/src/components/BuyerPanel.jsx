import { useState } from 'react';
import Field from './Field.jsx';

function AdminActions({ onEdit, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  return confirming ? (
    <div className="loc-stack">
      <p className="empty-note">Delete this shop?</p>
      <button type="button" className="btn btn--danger btn--block" onClick={onDelete}>Confirm Delete</button>
      <button type="button" className="btn btn--secondary btn--block" onClick={() => setConfirming(false)}>Cancel</button>
    </div>
  ) : (
    <div className="loc-stack">
      <button type="button" className="btn btn--secondary btn--block" onClick={onEdit}>Edit Shop</button>
      <button type="button" className="btn btn--secondary btn--block" onClick={() => setConfirming(true)}>Delete Shop</button>
    </div>
  );
}

const mins = (km) => Math.max(1, Math.round((km / 25) * 60));

export default function BuyerPanel({
  located, pinning, onPin, onLocate, shop, stock, admin, onAddStock, onRemoveStock, onEdit, onDelete,
  routes, routeIndex, onRoute, onSave, saved, onPick,
}) {
  const [title, setTitle] = useState('');
  return (
    <section aria-labelledby="buyer-heading" className="panel-form">
      <div className="panel-title-row">
        <h2 id="buyer-heading" className="panel-title">Details</h2>
      </div>

      <div className="block">
        <h3 className="step-title">Your Location</h3>
        <div className="loc-stack">
          <button type="button" className="btn btn--primary btn--block" onClick={onLocate}>Real Time Location</button>
          <span className="or">or</span>
          <button type="button" className="btn btn--secondary btn--block" onClick={onPin}>{pinning ? 'Click The Map…' : 'Click The Map'}</button>
        </div>
      </div>

      <div className="block">
        <h3 className="step-title">Shop Details</h3>
        {shop ? (
          <div className="info">
            <strong className="info-name">{shop.name}</strong>
            {shop.street && <span className="muted">{shop.street}</span>}
            {shop.brand && shop.brand !== shop.name && <span className="muted">{shop.brand}</span>}
            <span className="mono small muted">{shop.lat.toFixed(5)}, {shop.lon.toFixed(5)}</span>
            {shop.km != null && <span className="info-km">{shop.km.toFixed(1)} km · about {mins(shop.km)} min</span>}
          </div>
        ) : <p className="empty-note">Click a shop on the map or in the list.</p>}
        {shop && admin && <AdminActions key={shop.id} onEdit={onEdit} onDelete={onDelete} />}
      </div>

      {shop && (
        <div className="block">
          <h3 className="step-title">Comics In Stock</h3>
          {stock.length === 0 && <p className="empty-note">No comics listed.</p>}
          <ul className="stock-list">
            {stock.map((t) => (
              <li key={t}>
                <span>{t}</span>
                {admin && <button type="button" className="btn btn--link btn--inline" aria-label={`Remove ${t}`} onClick={() => onRemoveStock(t)}>Remove</button>}
              </li>
            ))}
          </ul>
          {admin && (
            <form className="stock-form" onSubmit={(e) => { e.preventDefault(); if (title.trim()) { onAddStock(title); setTitle(''); } }}>
              <Field id="add-comic" label="Add Comic" list="comic-options" value={title} onChange={setTitle} />
              <button type="submit" className="btn btn--secondary btn--block">Add Comic</button>
            </form>
          )}
        </div>
      )}

      <div className="block">
        <h3 className="step-title">Routes</h3>
        {routes.length ? (
          <>
            <ol className="route-list">
              {routes.map((r, i) => (
                <li key={i}>
                  <label className={`route${i === routeIndex ? ' route--selected' : ''}`}>
                    <input type="radio" name="route" aria-label={`Route ${i + 1}`} checked={i === routeIndex} onChange={() => onRoute(i)} />
                    <span className="route-body">
                      <span className="route-title">
                        <span className="route-name">Route {i + 1}</span>
                        {i === 0 && <span className="recommended-pill">Shortest</span>}
                      </span>
                      <span className="mono small muted">about {mins(r.km)} min</span>
                    </span>
                    <span className="result-km mono">{r.km.toFixed(1)}<span className="result-km-unit"> km</span></span>
                  </label>
                </li>
              ))}
            </ol>
            <button type="button" className="btn btn--secondary btn--block" onClick={onSave}>Save Navigation</button>
          </>
        ) : <p className="empty-note">{located ? 'Pick a reachable shop to see routes.' : 'Set your location, then pick a shop.'}</p>}
      </div>

      {saved.length > 0 && (
        <div className="block saved-list">
          <h3 className="step-title">Saved Navigations</h3>
          {saved.map((s) => (
            <button type="button" key={s.id} className="btn btn--link saved-item" onClick={() => onPick(s.id)}>{s.name} · {s.km.toFixed(1)} km</button>
          ))}
        </div>
      )}
    </section>
  );
}
