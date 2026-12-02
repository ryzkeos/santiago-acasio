import TitleField from './TitleField.jsx';
import Step from './Step.jsx';
import PinCard from './PinCard.jsx';

export default function BuyerPanel({ buyer, onChange, buyerPin, pinMode, onPin, buyerId, onSave, onFind, busy, catalog }) {
  return (
    <section aria-labelledby="buyer-heading" className="panel-form">
      <div className="panel-title-row">
        <h2 id="buyer-heading" className="panel-title">Find A Comic</h2>
        {buyerId !== null && <span className="saved-tag">Saved</span>}
      </div>
      <p className="panel-intro">Tell us what you want and where you are. Shops are ranked by road distance.</p>

      <Step n={1} title="What Are You Looking For?">
        <TitleField id="buyer-title-1" label="Looking For 1" value={buyer.lookingFor1} catalog={catalog} onChange={(v) => onChange('lookingFor1', v)} />
        <TitleField id="buyer-title-2" label="Looking For 2" optional value={buyer.lookingFor2} catalog={catalog} onChange={(v) => onChange('lookingFor2', v)} />
      </Step>

      <Step n={2} title="Where Are You?">
        <PinCard pin={buyerPin} pinning={pinMode === 'buyer'} onPin={() => onPin('buyer')} />
      </Step>

      <div className="action-stack">
        <button type="button" className="btn btn--primary btn--block btn--lg" onClick={onFind} disabled={busy}>Find Sellers</button>
        <button type="button" className="btn btn--secondary btn--block" onClick={onSave} disabled={busy}>Save Buyer</button>
      </div>
    </section>
  );
}
