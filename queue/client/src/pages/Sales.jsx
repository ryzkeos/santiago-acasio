import { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';

export default function Sales() {
  const [data, setData] = useState({ summary: { count: 0, totalCents: 0 }, sales: [] });
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    api.get(`/sales?${params}`).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message));
  }, [from, to]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Sales</h1>
          <p className="muted">Recorded when an order is claimed.</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="card">
          <div className="label">Sales</div>
          <div className="stat-value">{data.summary.count}</div>
        </div>
        <div className="card">
          <div className="label">Revenue</div>
          <div className="stat-value">{formatMoney(data.summary.totalCents)}</div>
        </div>
      </div>

      <div className="toolbar">
        <div>
          <label className="label" htmlFor="from">From</label>
          <input id="from" className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="to">To</label>
          <input id="to" className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <table className="table">
        <thead>
          <tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Clerk</th><th>Sold at</th></tr>
        </thead>
        <tbody>
          {data.sales.map((s) => (
            <tr key={s.id}>
              <td>{s.orderNo}</td>
              <td>{s.customerName}</td>
              <td>
                <ul className="items-list">
                  {s.items.map((i, n) => <li key={n}>{i.quantity} × {i.title}</li>)}
                </ul>
              </td>
              <td>{formatMoney(s.totalCents)}</td>
              <td>{s.clerkName}</td>
              <td>{s.soldAt.slice(0, 16)}</td>
            </tr>
          ))}
          {data.sales.length === 0 && <tr><td colSpan="6" className="muted">No sales yet.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
