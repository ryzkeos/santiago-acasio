import Field from './Field.jsx';

export default function SellerPanel({ editing, name, onName, street, onStreet, pin, pinning, onPin, onSave, onCancel }) {
  return (
    <section aria-labelledby="seller-heading" className="panel-form">
      <div className="panel-title-row">
        <h2 id="seller-heading" className="panel-title">{editing ? 'Edit Shop' : 'Add Shop'}</h2>
      </div>
      <Field id="shop-name" label="Shop Name" value={name} onChange={onName} />
      <Field id="shop-street" label="Street" optional value={street} onChange={onStreet} />
      <div className="loc-stack">
        <button type="button" className="btn btn--secondary btn--block" onClick={onPin}>
          {pinning ? 'Click The Map…' : pin ? 'Location Set · Move' : editing ? 'Move On The Map' : 'Click The Map'}
        </button>
        <button type="button" className="btn btn--dark btn--block btn--lg" onClick={onSave}>Save Shop</button>
        {editing && <button type="button" className="btn btn--secondary btn--block" onClick={onCancel}>Cancel</button>}
      </div>
    </section>
  );
}
