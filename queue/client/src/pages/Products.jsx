import { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';
import { useAuth } from '../auth.jsx';
import CoverImage from '../components/CoverImage.jsx';

const EMPTY = { title: '', issueNumber: '', publisher: '', condition: '', price: '', stock: '0', coverUrl: '' };

function ProductForm({ product, onSaved, onCancel }) {
  const editing = !!product;
  const [form, setForm] = useState(
    editing ? { ...product, price: (product.priceCents / 100).toFixed(2), coverUrl: product.coverUrl || '' } : EMPTY
  );
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    const priceCents = Math.round(parseFloat(form.price) * 100);
    if (Number.isNaN(priceCents)) return setError('priceCents must be a valid price.');
    const body = {
      title: form.title, issueNumber: form.issueNumber, publisher: form.publisher,
      condition: form.condition, priceCents, coverUrl: form.coverUrl,
    };
    try {
      if (editing) await api.patch(`/products/${product.id}`, body);
      else await api.post('/products', { ...body, stock: parseInt(form.stock, 10) });
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  const field = (id, label, extra = {}) => (
    <div>
      <label className="label" htmlFor={`pf-${id}`}>{label}</label>
      <input id={`pf-${id}`} className="input" value={form[id]} onChange={set(id)} {...extra} />
    </div>
  );

  return (
    <form className="card stack" onSubmit={submit}>
      <h2>{editing ? `Edit ${product.title}` : 'Add Product'}</h2>
      <div className="form-grid">
        {field('title', 'Title', { required: true })}
        {field('issueNumber', 'Issue Number', { required: true })}
        {field('publisher', 'Publisher', { required: true })}
        {field('condition', 'Condition', { required: true })}
        {field('price', 'Price (USD)', { type: 'number', min: '0', step: '0.01', required: true })}
        {!editing && field('stock', 'Starting Stock', { type: 'number', min: '0', step: '1', required: true })}
        {field('coverUrl', 'Cover URL (Optional)', { type: 'url' })}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row-actions">
        <button className="btn btn-primary">{editing ? 'Save Changes' : 'Add Product'}</button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function RestockControl({ product, onDone }) {
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState('1');
  const [error, setError] = useState('');

  async function confirm() {
    try {
      await api.post(`/products/${product.id}/restock`, { quantity: parseInt(qty, 10) });
      setOpen(false);
      setQty('1');
      setError('');
      onDone();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!open) return <button className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>Restock</button>;
  return (
    <span className="row-actions">
      <label className="label" htmlFor={`rs-${product.id}`} style={{ margin: 0 }}>Qty</label>
      <input id={`rs-${product.id}`} className="input input-sm" type="number" min="1" step="1"
        value={qty} onChange={(e) => setQty(e.target.value)} />
      <button className="btn btn-primary btn-sm" onClick={confirm}>Confirm</button>
      <button className="btn btn-secondary btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      {error && <span className="error">{error}</span>}
    </span>
  );
}

export default function Products() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState(null); // null | 'new' | product being edited

  async function load() {
    try {
      setProducts(await api.get(`/products?q=${encodeURIComponent(q)}`));
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => { load(); }, [q]);

  const saved = () => { setForm(null); load(); };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Products</h1>
          <p className="muted">{isAdmin ? 'Manage the catalogue, prices and stock.' : 'Browse the catalogue.'}</p>
        </div>
        {isAdmin && <button className="btn btn-primary" onClick={() => setForm('new')}>Add Product</button>}
      </div>

      {form && <ProductForm key={form === 'new' ? 'new' : form.id} product={form === 'new' ? null : form} onSaved={saved} onCancel={() => setForm(null)} />}

      <div className="toolbar">
        <div>
          <label className="label" htmlFor="search">Search Title or Publisher</label>
          <input id="search" className="input" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 280 }} />
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <table className="table">
        <thead>
          <tr>
            <th>Cover</th><th>Title</th><th>Issue</th><th>Publisher</th><th>Condition</th><th>Price</th><th className="center">Stock</th>
            {isAdmin && <th className="center">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td><CoverImage product={p} /></td>
              <td>{p.title}</td>
              <td>#{p.issueNumber}</td>
              <td>{p.publisher}</td>
              <td>{p.condition}</td>
              <td>{formatMoney(p.priceCents)}</td>
              <td className="center">{p.stock === 0 ? <span className="pill pill-danger">Out of Stock</span> : p.stock}</td>
              {isAdmin && (
                <td className="center">
                  <div className="row-actions center">
                    <button className="btn btn-secondary btn-sm" onClick={() => setForm(p)}>Edit</button>
                    <RestockControl product={p} onDone={load} />
                  </div>
                </td>
              )}
            </tr>
          ))}
          {products.length === 0 && (
            <tr><td colSpan={isAdmin ? 8 : 7} className="muted">No Products Found</td></tr>
          )}
        </tbody>
      </table>
    </>
  );
}
