import Field from './Field.jsx';

export default function SellerPanel({ name, onName, pin, pinning, onPin, onSave }) {
  return (
    <section aria-labelledby="seller-heading" className="panel-form">
      <div className="panel-title-row">
        <h2 id="seller-heading" className="panel-title">Add Shop</h2>
      </div>
      <Field id="shop-name" label="Shop Name" value={name} onChange={onName} />
      <div className="loc-stack">
        <button type="button" className="btn btn--secondary btn--block" onClick={onPin}>
          {pinning ? 'Click The Map…' : pin ? 'Location Set · Move' : 'Click The Map'}
        </button>
        <button type="button" className="btn btn--dark btn--block btn--lg" onClick={onSave}>Save Shop</button>
      </div>
    </section>
  );
}
