import { formatMoney } from '../api.js';

/** Shows one queue as a line of tickets. Position 1 is the head (front). */
export default function QueueView({ title, queue, actionLabel, onAction, canAct, timeField }) {
  const { size, isEmpty, front, items } = queue;
  const itemTotal = items.reduce((total, order) => total + (order.itemCount || 0), 0);

  return (
    <section className="queue-section" aria-label={title}>
      <div className="page-head">
        <h2>{title}</h2>
        {canAct && (
          <button className="btn btn-primary" onClick={onAction} disabled={isEmpty}>{actionLabel}</button>
        )}
      </div>

      <div className="stat-grid">
        <div className="card stat-card">
          <span className="stat-label">Orders in Queue</span>
          <span className="stat-value">{size}</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label">Items in Queue</span>
          <span className="stat-value">{itemTotal}</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label">Next Order</span>
          <span className="stat-value stat-value-id">{front ? front.orderNo : '—'}</span>
          {front && <span className="stat-meta">{front.customerName}</span>}
        </div>
      </div>

      {isEmpty ? (
        <div className="queue-empty">No Queue Yet</div>
      ) : (
        <>
          <div className="tickets">
            {items.map((order, i) => (
              <article className={`ticket${i === 0 ? ' ticket-front' : ''}`} key={order.id}>
                <span className="ticket-tag">{i === 0 ? 'Now Serving' : `Position ${i + 1}`}</span>
                <strong className="ticket-no">{order.orderNo}</strong>
                <span>{order.customerName}</span>
                <span className="ticket-foot">
                  <span>Items: {order.itemCount}</span>
                  <span>{formatMoney(order.totalCents)}</span>
                </span>
              </article>
            ))}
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
                  <td>{o[timeField] ? o[timeField].slice(0, 19) : '—'}</td>
                  <td><span className={`pill ${i === 0 ? 'pill-accent' : ''}`}>{i === 0 ? 'Next Up' : 'Waiting'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
