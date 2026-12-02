import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Cover from '../../components/Cover.jsx';
import { api } from '../../api/client.js';

// The catalog on one timeline: every real release year with its comics, oldest at the top.
export default function Timeline() {
  const [comics, setComics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    api.comics()
      .then((c) => current && setComics(c))
      .catch(() => current && setError("Couldn't load the timeline."));
    return () => { current = false; };
  }, []);

  const byYear = new Map();
  for (const c of comics ?? []) byYear.set(c.release_year, [...(byYear.get(c.release_year) ?? []), c]);
  const years = [...byYear.keys()].sort((a, b) => a - b);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-10">
      <h1 className="text-[34px] font-extrabold tracking-[-1px]">Timeline</h1>
      <p className="mt-1 text-[15px] text-muted">Every comic by its real release year, oldest first.</p>
      {error && <p className="mt-6 text-danger">{error}</p>}
      <ol className="mt-8 border-l-2 border-border pl-6">
        {years.map((year) => (
          <li key={year} className="relative pb-8">
            <span className="absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2 border-accent bg-bg" aria-hidden="true" />
            <div className="flex items-baseline gap-3">
              <h2 className="text-2xl font-extrabold">{year}</h2>
              <span className="text-sm text-muted">
                {byYear.get(year).length === 1 ? '1 comic' : `${byYear.get(year).length} comics`}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-3">
              {byYear.get(year).map((c) => (
                <Link key={c.id} to={`/comics/${c.id}`} className="group w-24 shrink-0">
                  <Cover comic={c} className="aspect-[2/3] w-24 rounded-[8px]" />
                  <div className="mt-1.5 truncate text-[13px] font-bold group-hover:text-accent">{c.title}</div>
                </Link>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}
