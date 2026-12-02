import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';

// Publishers derived from the real catalog: one card per publisher with its comic count.
export default function Publishers() {
  const [comics, setComics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    api.comics()
      .then((c) => current && setComics(c))
      .catch(() => current && setError("Couldn't load the publishers."));
    return () => { current = false; };
  }, []);

  if (error) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-10">
        <h1 className="text-[34px] font-extrabold tracking-[-1px]">Publishers</h1>
        <p className="mt-6 text-danger">{error}</p>
      </main>
    );
  }

  const byPublisher = new Map();
  for (const c of comics ?? []) {
    const entry = byPublisher.get(c.publisher) ?? { count: 0, cover: c.cover_image, id: c.id };
    entry.count += 1;
    byPublisher.set(c.publisher, entry);
  }
  const publishers = [...byPublisher.entries()].sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]));

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-10">
      <h1 className="text-[34px] font-extrabold tracking-[-1px]">Publishers</h1>
      <p className="mt-1 text-[15px] text-muted">
        {comics ? `${publishers.length} publishers in the catalog.` : 'Loading…'}
      </p>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {publishers.map(([name, { count }]) => (
          <Link
            key={name}
            to={`/publishers/${encodeURIComponent(name)}`}
            className="flex items-center justify-between rounded-[10px] border border-border p-4 hover:text-accent"
          >
            <span className="min-w-0 truncate text-[15px] font-bold">{name}</span>
            <span className="ml-3 shrink-0 rounded-[6px] bg-surface px-2 py-1 text-xs font-extrabold">
              {count} {count === 1 ? 'Comic' : 'Comics'}
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
