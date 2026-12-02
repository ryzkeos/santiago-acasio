import { formatMoney } from '../api.js';

const arrow = (
  <svg className="queue-arrow" width="28" height="16" viewBox="0 0 28 16" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 8h22M18 2l6 6-6 6" />
  </svg>
);

/** Shows one queue as a linked list. Position 1 is the head (front). */
export default function QueueView({ title, queue, actionLabel, onAction, canAct, timeField }) {
  const { size, isEmpty, front, items } = queue;
  const last = items.length - 1;

  return (
    <section className="queue-section" aria-label={title}>
      <div className="page-head">
        <h2>{title}</h2>
        {canAct && (
          <button className="btn btn-primary" onClick={onAction} disabled={isEmpty}>{actionLabel}</button>
        )}
      </div>

      <div className="stat-grid">
        <div className="card">
          <div className="label">size()</div>
          <div className="stat-value">{size}</div>
        </div>
        <div className="card">
          <div className="label">peek()</div>
          <div className="stat-value stat-small">{front ? `${front.orderNo} · ${front.customerName}` : 'null'}</div>
        </div>
        <div className="card">
          <div className="label">isEmpty()</div>
          <div className="stat-value">{String(isEmpty)}</div>
        </div>
      </div>

      <div className="card">
        {isEmpty ? (
          <p className="muted">Queue is empty — head = tail = null</p>
        ) : (
          <div className="queue-strip">
            {items.map((order, i) => (
              <div className="queue-cell" key={order.id}>
                <div className="queue-tag">
                  {i === 0 && 'FRONT (head)'}
                  {i === last && (i === 0 ? ' · REAR (tail)' : 'REAR (tail)')}
                </div>
                <div className="queue-row">
                  <div className={`queue-node${i === 0 ? ' queue-node-front' : ''}`}>
                    <strong>{order.orderNo}</strong>
                    <span>{order.customerName}</span>
                    <span className="muted">{formatMoney(order.totalCents)}</span>
                  </div>
                  {i < last && arrow}
                </div>
              </div>
            ))}
            <div className="queue-cell">
              <div className="queue-tag" />
              <div className="queue-row queue-null muted">{arrow}null</div>
            </div>
          </div>
        )}
        <p className="muted queue-caption">Linked-list queue · enqueue / dequeue / peek O(1) · traversal O(n)</p>
      </div>

      <table className="table">
        <thead>
          <tr><th>Pos</th><th>Order</th><th>Customer</th><th>Phone</th><th>Items</th><th>Total</th><th>Time</th><th /></tr>
        </thead>
        <tbody>
          {items.map((o, i) => (
            <tr key={o.id}>
              <td>{i + 1}</td>
              <td>{o.orderNo}</td>
              <td>{o.customerName}</td>
              <td>{o.customerPhone}</td>
              <td>{o.itemCount}</td>
              <td>{formatMoney(o.totalCents)}</td>
              <td>{(o[timeField] || '').slice(0, 19)}</td>
              <td><span className={`pill ${i === 0 ? 'pill-accent' : ''}`}>{i === 0 ? 'Next up' : 'Waiting'}</span></td>
            </tr>
          ))}
          {isEmpty && <tr><td colSpan="8" className="muted">Nothing here.</td></tr>}
        </tbody>
      </table>
    </section>
  );
}
