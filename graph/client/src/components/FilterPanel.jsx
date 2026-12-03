import { useState } from 'react';
import Field from './Field.jsx';
import ResultsTable from './ResultsTable.jsx';

const RANGES = [null, 2, 5, 10];

export default function FilterPanel({ comics, query, onQuery, comic, onComic, maxKm, onMaxKm, onReset, located, rows, total, selectedId, onSelect }) {
  const [open, setOpen] = useState(false);
  const q = query.trim().toLowerCase();
  const list = comics.filter((c) => c.title.toLowerCase().includes(q));
  return (
    <section aria-labelledby="filters-heading" className="panel-form">
      <div className="panel-title-row">
        <h2 id="filters-heading" className="panel-title">Bookshops</h2>
      </div>

      <div className="block">
        <h3 className="step-title">Comics</h3>
        <div
          className="combo"
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
          onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
        >
          <Field
            id="comic-search" label="Search Comics" optional autoComplete="off" value={query}
            onClick={() => setOpen(true)} onFocus={() => setOpen(true)}
            onChange={(v) => { onQuery(v); if (comic) onComic(null); setOpen(true); }}
          />
          {open && (
            <ul className="comic-list comic-list--overlay">
              {list.length === 0 && <li className="empty-note">No comics found.</li>}
              {list.map((c) => (
                <li key={c.key}>
                  <button type="button" className={`comic${comic === c.key ? ' comic--on' : ''}`} onClick={() => { onComic(c.key); onQuery(c.title); setOpen(false); }}>
                    <span className="comic-title">{c.title}</span>
                    <span className="mono small">{c.count}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="chips" role="group" aria-label="Maximum distance">
          {RANGES.map((r) => (
            <button type="button" key={r ?? 'any'} className={`chip${maxKm === r ? ' chip--on' : ''}`} aria-pressed={maxKm === r} disabled={r !== null && !located} onClick={() => onMaxKm(r)}>
              {r === null ? 'Any Distance' : `≤ ${r} km`}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn--secondary btn--block" onClick={onReset} disabled={!query && !comic && maxKm === null}>Reset Filter</button>
      </div>

      <ResultsTable rows={rows} total={total} located={located} selectedId={selectedId} onSelect={onSelect} />
    </section>
  );
}
