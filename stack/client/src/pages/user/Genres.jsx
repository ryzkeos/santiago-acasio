import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';

// Every genre in stack order (top first) with a live count of its comics.
export default function Genres() {
  const [genres, setGenres] = useState([]);
  const [comics, setComics] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    Promise.all([api.genres(), api.comics()])
      .then(([g, c]) => current && (setGenres(g), setComics(c)))
      .catch(() => current && setError("Couldn't load the genres."));
    return () => { current = false; };
  }, []);

  const count = (id) => comics.filter((c) => c.genre_id === id).length;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-10">
      <h1 className="text-[34px] font-extrabold tracking-[-1px]">Genres</h1>
      <p className="mt-1 text-[15px] text-muted">Every genre in the stack, top first.</p>
      {error && <p className="mt-6 text-danger">{error}</p>}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {genres.map((g) => (
          <Link
            key={g.id}
            to={`/?genre=${g.id}`}
            className="flex items-center justify-between rounded-[10px] border border-border p-4 hover:text-accent"
          >
            <span className="text-[15px] font-bold">{g.name}</span>
            <span className="rounded-[6px] bg-surface px-2 py-1 text-xs font-extrabold">
              {count(g.id)} {count(g.id) === 1 ? 'Comic' : 'Comics'}
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
