import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import Cover from '../../components/Cover.jsx';
import StackBadge from '../../components/StackBadge.jsx';

// The comics stack itself: every comic in true stack order, #1 TOP first. Position = real push order.
export default function StackView() {
  const [comics, setComics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    api.comics()
      .then((c) => current && setComics(c))
      .catch(() => current && setError("Couldn't load the stack."));
    return () => { current = false; };
  }, []);

  const sorted = [...(comics ?? [])].sort((a, b) => a.position - b.position);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-10">
      <h1 className="text-[34px] font-extrabold tracking-[-1px]">The Stack</h1>
      <p className="mt-1 text-[15px] text-muted">
        {comics ? `All ${comics.length} comics in stack order — #1 is on top, the next one out.` : 'Loading…'}
      </p>
      {error && <p className="mt-6 text-danger">{error}</p>}
      <ol className="mt-6 flex flex-col gap-3">
        {sorted.map((c, i) => (
          <li key={c.id}>
            <Link
              to={`/comics/${c.id}`}
              className="flex items-center gap-4 rounded-[10px] border border-border p-3 hover:text-accent"
            >
              <StackBadge position={c.position} className="shrink-0" />
              <Cover comic={c} className="h-20 w-14 shrink-0 rounded-[6px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold">{c.title}</span>
                <span className="block truncate text-[13px] text-muted">
                  {c.author} · {c.release_year} · {c.genre}
                </span>
              </span>
              {i === 0 && <span className="shrink-0 text-xs font-extrabold tracking-[1px] text-accent">TOP</span>}
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
