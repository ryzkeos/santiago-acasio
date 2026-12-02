export default function StatusBar({ status, graph }) {
  return (
    <footer className="status-bar">
      <div role="status" aria-live="polite" className="status-message">
        <span className={`status-dot status-dot--${status.tone}`} aria-hidden="true" />
        <span>{status.text}</span>
      </div>
      <span className="mono small muted">
        graph: {graph ? graph.vertices.length : 0} vertices · {graph ? graph.edges.length : 0} edges
      </span>
    </footer>
  );
}
