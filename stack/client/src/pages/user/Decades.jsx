import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import ComicCard from '../../components/ComicCard.jsx';

// The catalog grouped by release decade, newest first. Real release years, no mock rows.
export default function Decades() {
  const [comics, setComics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    api.comics()
      .then((c) => current && setComics(c))
      .catch(() => current && setError("Couldn't load the decades."));
    return () => { current = false; };
  }, []);

  const byDecade = new Map();
  for (const c of comics ?? []) {
    const decade = `${Math.floor(c.release_year / 10) * 10}s`;
    byDecade.set(decade, [...(byDecade.get(decade) ?? []), c]);
  }
  const decades = [...byDecade.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-10">
      <h1 className="text-[34px] font-extrabold tracking-[-1px]">Decades</h1>
      <p className="mt-1 text-[15px] text-muted">The catalog grouped by release decade, newest first.</p>
      {error && <p className="mt-6 text-danger">{error}</p>}
      {decades.map(([decade, list]) => (
        <section key={decade} className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold">{decade}</h2>
            <span className="text-sm text-muted">{list.length} {list.length === 1 ? 'comic' : 'comics'}</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {list
              .slice()
              .sort((a, b) => b.release_year - a.release_year)
              .map((c) => <ComicCard key={c.id} comic={c} />)}
          </div>
        </section>
      ))}
    </main>
  );
}

