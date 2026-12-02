import Field from './Field.jsx';
import TitleField from './TitleField.jsx';
import Step from './Step.jsx';
import PinCard from './PinCard.jsx';

export default function BuyerPanel({ buyer, onChange, buyerPin, pinMode, onPin, buyerId, onSave, onFind, busy, catalog }) {
  return (
    <section aria-labelledby="buyer-heading" className="panel-form">
      <div className="panel-title-row">
        <h2 id="buyer-heading" className="panel-title">Find a comic</h2>
        {buyerId !== null && <span className="saved-tag">Saved</span>}
      </div>
      <p className="panel-intro">Tell us what you want and where you are. Shops are ranked by road distance.</p>

      <Step n={1} title="What are you looking for?">
        <TitleField id="buyer-title-1" label="Looking for 1" value={buyer.lookingFor1} catalog={catalog} onChange={(v) => onChange('lookingFor1', v)} />
        <TitleField id="buyer-title-2" label="Looking for 2" optional value={buyer.lookingFor2} catalog={catalog} onChange={(v) => onChange('lookingFor2', v)} />
      </Step>

      <Step n={2} title="Where are you?">
        <PinCard pin={buyerPin} pinning={pinMode === 'buyer'} onPin={() => onPin('buyer')} />
      </Step>

      <Step n={3} title="Your details">
        <Field id="buyer-name" label="Name" value={buyer.name} onChange={(v) => onChange('name', v)} />
        <div className="field-row">
          <Field id="buyer-contact" label="Contact no." value={buyer.contact} maxLength={20} inputMode="tel" onChange={(v) => onChange('contact', v)} />
          <Field id="buyer-business" label="Business name" optional value={buyer.businessName} onChange={(v) => onChange('businessName', v)} />
        </div>
      </Step>

      <div className="action-stack">
        <button type="button" className="btn btn--primary btn--block btn--lg" onClick={onFind} disabled={busy}>Find sellers</button>
        <button type="button" className="btn btn--secondary btn--block" onClick={onSave} disabled={busy}>Save buyer</button>
      </div>
    </section>
  );
}
