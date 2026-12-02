import Field from './Field.jsx';
import Step from './Step.jsx';
import PinCard from './PinCard.jsx';

const MAX_LISTINGS = 5;

export default function SellerPanel({
  user, seller, onChange, onListingChange, onAddListing, onRemoveListing,
  sellerPin, pinMode, onPin, nextLabel, onSave, busy,
}) {
  if (user.hasStore) {
    return (
      <section aria-labelledby="seller-heading" className="panel-form">
        <div className="panel-title-row">
          <h2 id="seller-heading" className="panel-title">List My Store</h2>
        </div>
        <p className="panel-intro">You already have a store on the map. Each account can list one store.</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="seller-heading" className="panel-form">
      <div className="panel-title-row">
        <h2 id="seller-heading" className="panel-title">List My Store</h2>
      </div>
      <p className="panel-intro">Add your shop, the comics you sell, and pin it on the map. It joins the road graph.</p>

      <Step n={1} title="Store Details">
        <p className="account-note">Listing as <strong>{user.name}</strong> · {user.contact}</p>
        {user.businessName
          ? <p className="account-note">Business Name: <strong>{user.businessName}</strong></p>
          : <Field id="seller-business" label="Business Name" value={seller.businessName} onChange={(v) => onChange('businessName', v)} />}
        <Field id="seller-address" label="Store Address" value={seller.address} onChange={(v) => onChange('address', v)} />
      </Step>

      <Step n={2} title="Comics For Sale">
        {seller.listings.map((l, i) => (
          <div className="comic-row" key={i}>
            <Field id={`seller-title-${i}`} label={`Comic Title ${i + 1}`} value={l.title} onChange={(v) => onListingChange(i, 'title', v)} />
            <Field id={`seller-price-${i}`} label="Price (₱)" className="field--price" value={l.price} maxLength={9} inputMode="decimal" onChange={(v) => onListingChange(i, 'price', v)} />
            {i > 0 && (
              <button type="button" className="btn btn--link btn--remove" onClick={() => onRemoveListing(i)} aria-label={`Remove comic ${i + 1}`}>
                Remove
              </button>
            )}
          </div>
        ))}
        {seller.listings.length < MAX_LISTINGS && (
          <button type="button" className="btn btn--link" onClick={onAddListing}>+ Add Comic</button>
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
        <button type="button" className="btn btn--dark btn--block btn--lg" onClick={onSave} disabled={busy}>Save Seller</button>
      </div>
    </section>
  );
}
