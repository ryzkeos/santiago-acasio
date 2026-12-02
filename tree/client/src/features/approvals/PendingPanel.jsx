export default function PendingPanel({ proposals, onApprove, onReject, busy }) {
  return (
    <section className="card" aria-labelledby="pending-heading">
      <h2 id="pending-heading">Pending Approvals</h2>
      {proposals.length === 0 ? <p className="muted">Nothing To Review.</p> : (
        <ul className="form-stack">
          {proposals.map((p) => (
            <li key={p.id} className="form-stack">
              <p><strong>{p.name}</strong> under {p.parentName}<span className="muted"> · by {p.proposedBy ?? 'Unknown'}</span></p>
              <div className="profile__actions">
                <button type="button" className="btn btn--primary" onClick={() => onApprove(p.id)} disabled={busy}>Approve</button>
                <button type="button" className="btn btn--secondary" onClick={() => onReject(p.id)} disabled={busy}>Reject</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
