export default function SummaryPanel({ groupName, paths, highlightPath, onSelect, busy }) {
  return (
    <section className="card summary" aria-labelledby="summary-heading">
      <div className="card-heading summary__heading">
        <h2 id="summary-heading">Summary <span className="muted">· all paths from {groupName}</span></h2>
        <span className="muted summary__total">{paths.length} {paths.length === 1 ? 'path' : 'paths'}</span>
      </div>
      <ul className="summary__paths">
        {paths.map((path, index) => {
          const active = path.length === highlightPath.length && path.every(({ id }, i) => id === highlightPath[i].id);
          return (
            <li key={path.at(-1).id}>
              <button type="button" className="summary__path" aria-pressed={active}
                onClick={() => onSelect(path, index)} disabled={busy}>
                <strong>Path {index + 1}</strong>
                <span>{path.map(({ name }) => name).join(' › ')}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
