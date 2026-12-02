const km = (n) => (n / 100).toFixed(1);

// Pin control shared by the buyer and seller forms. Only the label and hint differ.
export default function PinCard({ pin, pinning, onPin, hint }) {
  if (pin && !pinning) {
    return (
      <div className="pin-card">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        <div className="pin-card-text">
          <span className="pin-card-title">Location pinned</span>
          <span className="mono-hint">{km(pin.x)}, {km(pin.y)} km</span>
        </div>
        <button type="button" className="btn btn--link btn--inline" onClick={onPin}>Move</button>
      </div>
    );
  }
  return (
    <div className="pin-idle">
      <button type="button" className="btn btn--secondary" onClick={onPin}>
        {pinning ? 'Click map…' : 'Pin location'}
      </button>
      {!pinning && hint && <span className="mono-hint">{hint}</span>}
    </div>
  );
}
