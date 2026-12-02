// Details for one seller: shown over the map when a shop is clicked. Data comes from GET /api/sellers.
export default function ShopCard({ seller, onClose }) {
  return (
    <aside className="shop-card" aria-label={`${seller.businessName} details`}>
      <div className="shop-card-head">
        <div className="shop-card-title">
          <span className="shop-card-name">{seller.businessName}</span>
          <span className="mono small shop-card-label">{seller.label}</span>
        </div>
        <button type="button" className="shop-card-close" onClick={onClose} aria-label="Close shop details">×</button>
      </div>
      <p className="shop-card-line">{seller.address}</p>
      <p className="shop-card-line mono small">{seller.contact}</p>
      <div className="field-label shop-card-sub">Comics for sale</div>
      <ul className="shop-card-list">
        {seller.listings.map((l) => (
          <li key={l.title} className="shop-card-item">
            <span>{l.title}</span>
            <span className="mono">₱{l.price}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
