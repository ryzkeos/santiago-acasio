import { useId } from 'react';

const VISIT_LIMIT = 25;

function formatVisits(visits) {
  const order = visits.slice(0, VISIT_LIMIT).map(({ name }, index) => `${index + 1} ${name}`).join(' → ');
  const remaining = visits.length - VISIT_LIMIT;
  return remaining > 0 ? `${order} …(+${remaining} more)` : order;
}

export default function HowItWorks({ how, open, onToggle }) {
  const contentId = useId();
  return (
    <section className="card how" aria-label="How It Works">
      <button type="button" className="how__toggle" aria-expanded={open} aria-controls={contentId} onClick={onToggle}>
        <span>How It Works{how && <span className="muted"> · {how.operation}</span>}</span>
        <span className="muted how__disclosure">{open ? 'Hide ▴' : 'Show ▾'}</span>
      </button>
      <div id={contentId} className="how__content" hidden={!open}>
        {how ? (
          <div className="how__columns">
            <dl className="how__facts">
              <div><dt>Algorithm</dt><dd>{how.algorithm}</dd></div>
              {how.visitOrder && <div><dt>Visit Order</dt><dd className="how__visit-order">{formatVisits(how.visitOrder)}</dd></div>}
              {how.rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className={typeof value === 'string' && value.includes(' › ') ? 'how__trail' : undefined}>{value}</dd>
                </div>
              ))}
            </dl>
            <dl className="how__facts how__cost">
              {how.cost.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          </div>
        ) : <p className="muted">Search or show a path to see the algorithm.</p>}
      </div>
    </section>
  );
}
