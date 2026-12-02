export default function StatusBar({ status }) {
  return (
    <footer className={`status-bar status-bar--${status.tone}`} role="status" aria-live="polite" aria-atomic="true">
      <span className="status-bar__dot" aria-hidden="true" />
      <strong>{status.message}</strong>
      {status.detail && <span className="status-bar__detail">{status.detail}</span>}
    </footer>
  );
}
