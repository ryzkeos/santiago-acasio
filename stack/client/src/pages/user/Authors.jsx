import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';

// Every author in the catalog, derived from the real comics, A-Z with live counts.
export default function Authors() {
  const [comics, setComics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    api.comics()
      .then((c) => current && setComics(c))
      .catch(() => current && setError("Couldn't load the authors."));
    return () => { current = false; };
  }, []);

  if (error) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-10">
        <h1 className="text-[34px] font-extrabold tracking-[-1px]">Authors</h1>
        <p className="mt-6 text-danger">{error}</p>
      </main>
    );
  }

  const byAuthor = new Map();
  for (const c of comics ?? []) {
    const entry = byAuthor.get(c.author) ?? { count: 0, latest: c.release_year };
    entry.count += 1;
    entry.latest = Math.max(entry.latest, c.release_year);
    byAuthor.set(c.author, entry);
  }
  const authors = [...byAuthor.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-10">
      <h1 className="text-[34px] font-extrabold tracking-[-1px]">Authors</h1>
      <p className="mt-1 text-[15px] text-muted">
        {comics ? `${authors.length} authors in the catalog.` : 'Loading…'}
      </p>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {authors.map(([name, { count, latest }]) => (
          <Link
            key={name}
            to={`/authors/${encodeURIComponent(name)}`}
            className="flex items-center justify-between rounded-[10px] border border-border p-4 hover:text-accent"
          >
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-bold">{name}</span>
              <span className="block text-xs text-muted">Latest {latest}</span>
            </span>
            <span className="ml-3 shrink-0 rounded-[6px] bg-surface px-2 py-1 text-xs font-extrabold">
              {count} {count === 1 ? 'Comic' : 'Comics'}
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
