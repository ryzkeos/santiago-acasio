import { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';
import CoverImage from '../components/CoverImage.jsx';

const BLANK = { name: '', phone: '', email: '' };

export default function NewOrder() {
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState('');
  const [customer, setCustomer] = useState(BLANK);
  const [cart, setCart] = useState([]); // [{ product, quantity }]
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadProducts = () => api.get('/products').then(setProducts).catch((e) => setMessage({ kind: 'error', text: e.message }));
  useEffect(() => { loadProducts(); }, []);

  const inCart = (id) => cart.some((l) => l.product.id === id);
  const available = products
    .filter((p) => p.stock > 0 && !inCart(p.id))
    .filter((p) => `${p.title} ${p.publisher}`.toLowerCase().includes(q.trim().toLowerCase()));

  const add = (product) => setCart([...cart, { product, quantity: 1 }]);
  const remove = (id) => setCart(cart.filter((l) => l.product.id !== id));
  const setQty = (id, value) => {
    setCart(cart.map((l) => {
      if (l.product.id !== id) return l;
      const n = Math.min(l.product.stock, Math.max(1, parseInt(value, 10) || 1));
      return { ...l, quantity: n };
    }));
  };

  const total = cart.reduce((sum, l) => sum + l.product.priceCents * l.quantity, 0);
  const valid = customer.name.trim() && customer.phone.trim() && cart.length > 0;
  const setField = (k) => (e) => setCustomer({ ...customer, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const { order, position } = await api.post('/orders', {
        customer,
        items: cart.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      });
      setMessage({ kind: 'success', text: `${order.orderNo} added to On Process queue — position ${position}` });
      setCustomer(BLANK);
      setCart([]);
    } catch (err) {
      // Keep the form as is so the clerk can adjust quantities.
      setMessage({ kind: 'error', text: err.message });
    } finally {
      setBusy(false);
      loadProducts();
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="page-head">
        <div>
          <h1>New Order</h1>
          <p className="muted">Stock is reserved as soon as the order joins the On Process queue.</p>
        </div>
      </div>

      <div className="card stack">
        <h2>Customer</h2>
        <div className="form-grid">
          <div>
            <label className="label" htmlFor="c-name">Name</label>
            <input id="c-name" className="input" value={customer.name} onChange={setField('name')} required />
          </div>
          <div>
            <label className="label" htmlFor="c-phone">Phone</label>
            <input id="c-phone" className="input" value={customer.phone} onChange={setField('phone')} required />
          </div>
          <div>
            <label className="label" htmlFor="c-email">Email (Optional)</label>
            <input id="c-email" className="input" type="email" value={customer.email} onChange={setField('email')} />
          </div>
        </div>
      </div>

      <div className="card stack">
        <h2>Items</h2>
        <div>
          <label className="label" htmlFor="picker-search">Find a Comic</label>
          <input id="picker-search" className="input" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
        </div>
        <ul className="picker">
          {available.map((p) => (
            <li key={p.id}>
              <CoverImage product={p} />
              <div className="picker-info">
                <strong>{p.title} #{p.issueNumber}</strong>
                <span className="muted">{formatMoney(p.priceCents)} · {p.stock} In Stock</span>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => add(p)}>Add</button>
            </li>
          ))}
          {available.length === 0 && <li className="muted">No Matching Products in Stock</li>}
        </ul>

        <table className="table">
          <thead>
            <tr><th>Item</th><th>Unit Price</th><th>Qty</th><th>Line Total</th><th /></tr>
          </thead>
          <tbody>
            {cart.map(({ product, quantity }) => (
              <tr key={product.id}>
                <td>{product.title} #{product.issueNumber}</td>
                <td>{formatMoney(product.priceCents)}</td>
                <td>
                  <label className="label sr-only" htmlFor={`qty-${product.id}`}>Quantity for {product.title}</label>
                  <input id={`qty-${product.id}`} className="input input-sm" type="number" min="1" max={product.stock}
                    value={quantity} onChange={(e) => setQty(product.id, e.target.value)} />
                </td>
                <td>{formatMoney(product.priceCents * quantity)}</td>
                <td><button type="button" className="btn btn-secondary btn-sm" onClick={() => remove(product.id)}>Remove</button></td>
              </tr>
            ))}
            {cart.length === 0 && <tr><td colSpan="5" className="muted">No Items Yet</td></tr>}
          </tbody>
        </table>
        <div className="cart-total"><span className="muted">Total</span> <strong>{formatMoney(total)}</strong></div>
      </div>

      {message && <p className={message.kind === 'error' ? 'error' : 'success'} role="status">{message.text}</p>}
      <button className="btn btn-primary btn-block" disabled={!valid || busy}>Add to On Process Queue</button>
    </form>
  );
}
