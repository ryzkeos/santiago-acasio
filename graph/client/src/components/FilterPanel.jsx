import Field from './Field.jsx';
import ResultsTable from './ResultsTable.jsx';

const RANGES = [null, 2, 5, 10];

export default function FilterPanel({ comics, query, onQuery, comic, onComic, maxKm, onMaxKm, located, rows, total, selectedId, onSelect }) {
  const q = query.trim().toLowerCase();
  const list = comics.filter((c) => c.title.toLowerCase().includes(q));
  return (
    <section aria-labelledby="filters-heading" className="panel-form">
      <div className="panel-title-row">
        <h2 id="filters-heading" className="panel-title">Bookshops</h2>
      </div>

      <div className="block">
        <h3 className="step-title">Comics</h3>
        <Field id="comic-search" label="Search Comics" optional value={query} onChange={onQuery} />
        <ul className="comic-list">
          {list.length === 0 && <li className="empty-note">No comics found.</li>}
          {list.map((c) => (
            <li key={c.key}>
              <button type="button" className={`comic${comic === c.key ? ' comic--on' : ''}`} aria-pressed={comic === c.key} onClick={() => onComic(comic === c.key ? null : c.key)}>
                <span className="comic-title">{c.title}</span>
                <span className="mono small">{c.count}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="chips" role="group" aria-label="Maximum distance">
          {RANGES.map((r) => (
            <button type="button" key={r ?? 'any'} className={`chip${maxKm === r ? ' chip--on' : ''}`} aria-pressed={maxKm === r} disabled={r !== null && !located} onClick={() => onMaxKm(r)}>
              {r === null ? 'Any Distance' : `≤ ${r} km`}
            </button>
          ))}
        </div>
      </div>

      <ResultsTable rows={rows} total={total} located={located} selectedId={selectedId} onSelect={onSelect} />
    </section>
  );
}
