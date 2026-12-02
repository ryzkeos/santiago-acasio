import { formatMoney } from '../api.js';

const localTime = (v) => (v ? new Date(`${v.replace(' ', 'T')}Z`).toLocaleString() : '—');

export default function Ticket({ order, sale, clerk, onClose }) {
  const rows = [
    ['Order', order.orderNo],
    ['Customer', order.customerName],
    ['Phone', order.customerPhone],
    ['Date', localTime(sale ? sale.soldAt : order.processedAt)],
    ['Served By', clerk],
  ];
  return (
    <div className="receipt-wrap">
      <article className="receipt" aria-label={sale ? 'Sales Receipt' : 'Claim Ticket'}>
        <header>
          <strong>Comic Book Collectors</strong>
          <span>{sale ? 'Sales Receipt' : 'Claim Ticket'}</span>
        </header>
        <div className="receipt-number">{order.orderNo.replace('ORD-', '#')}</div>
        <dl>
          {rows.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        <ul>
          {order.items.map((item) => (
            <li key={item.productId}>
              <span>{item.quantity} × {item.title}</span>
              <span>{formatMoney(item.quantity * item.unitPriceCents)}</span>
            </li>
          ))}
        </ul>
        <div className="receipt-total"><span>Total</span><span>{formatMoney(order.totalCents)}</span></div>
        <footer>{sale ? 'Paid and claimed. Thank you.' : 'Present this ticket to claim your order.'}</footer>
      </article>
      <div className="row-actions center no-print">
        <button className="btn btn-primary btn-sm" onClick={() => window.print()}>Print</button>
        <button className="btn btn-secondary btn-sm" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
