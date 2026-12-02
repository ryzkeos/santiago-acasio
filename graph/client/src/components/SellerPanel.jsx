import Field from './Field.jsx';
import Step from './Step.jsx';
import PinCard from './PinCard.jsx';

const MAX_LISTINGS = 5;

export default function SellerPanel({
  seller, onChange, onListingChange, onAddListing, onRemoveListing,
  sellerPin, pinMode, onPin, nextLabel, onSave, busy,
}) {
  return (
    <section aria-labelledby="seller-heading" className="panel-form">
      <div className="panel-title-row">
        <h2 id="seller-heading" className="panel-title">List my store</h2>
      </div>
      <p className="panel-intro">Add your shop, the comics you sell, and pin it on the map. It joins the road graph.</p>

      <Step n={1} title="Store details">
        <div className="field-row">
          <Field id="seller-name" label="Seller name" value={seller.name} onChange={(v) => onChange('name', v)} />
          <Field id="seller-contact" label="Contact no." value={seller.contact} maxLength={20} inputMode="tel" onChange={(v) => onChange('contact', v)} />
        </div>
        <Field id="seller-business" label="Business name" value={seller.businessName} onChange={(v) => onChange('businessName', v)} />
        <Field id="seller-address" label="Store address" value={seller.address} onChange={(v) => onChange('address', v)} />
      </Step>

      <Step n={2} title="Comics for sale">
        {seller.listings.map((l, i) => (
          <div className="comic-row" key={i}>
            <Field id={`seller-title-${i}`} label={`Comic title ${i + 1}`} value={l.title} onChange={(v) => onListingChange(i, 'title', v)} />
            <Field id={`seller-price-${i}`} label="Price (₱)" className="field--price" value={l.price} maxLength={9} inputMode="decimal" onChange={(v) => onListingChange(i, 'price', v)} />
            {i > 0 && (
              <button type="button" className="btn btn--link btn--remove" onClick={() => onRemoveListing(i)} aria-label={`Remove comic ${i + 1}`}>
                Remove
              </button>
            )}
          </div>
        ))}
        {seller.listings.length < MAX_LISTINGS && (
          <button type="button" className="btn btn--link" onClick={onAddListing}>+ Add comic</button>
        )}
      </Step>

      <Step n={3} title="Location">
        <PinCard
          pin={sellerPin}
          pinning={pinMode === 'seller'}
          onPin={() => onPin('seller')}
          hint={`Click the map to place ${nextLabel}`}
        />
      </Step>

      <div className="action-stack">
        <button type="button" className="btn btn--dark btn--block btn--lg" onClick={onSave} disabled={busy}>Save seller</button>
      </div>
    </section>
  );
}
