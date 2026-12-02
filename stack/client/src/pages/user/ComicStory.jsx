import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import Cover from '../../components/Cover.jsx';
import StackBadge from '../../components/StackBadge.jsx';

// Same-story navigation: the comics stacked right above and below this one (real positions).
function StackNeighbors({ comic }) {
  const [neighbors, setNeighbors] = useState(null);
  useEffect(() => {
    let current = true;
    api.comics()
      .then((all) => {
        if (!current) return;
        const sorted = [...all].sort((a, b) => a.position - b.position);
        const i = sorted.findIndex((c) => c.id === comic.id);
        setNeighbors({ above: i > 0 ? sorted[i - 1] : null, below: i < sorted.length - 1 ? sorted[i + 1] : null });
      })
      .catch(() => {});
    return () => { current = false; };
  }, [comic.id]);

  if (!neighbors) return null;
  return (
    <nav className="mt-8 flex flex-wrap items-stretch justify-between gap-3 border-t border-border pt-6">
      {neighbors.above ? (
        <Link to={`/comics/${neighbors.above.id}/story`} className="flex min-w-0 flex-1 flex-col rounded-[10px] border border-border p-4 hover:text-accent">
          <span className="text-xs font-bold tracking-[1px] text-muted">← Above In The Stack · #{neighbors.above.position}</span>
          <span className="mt-1 truncate text-[15px] font-bold">{neighbors.above.title}</span>
        </Link>
      ) : <span className="flex-1" />}
      {neighbors.below ? (
        <Link to={`/comics/${neighbors.below.id}/story`} className="flex min-w-0 flex-1 flex-col items-end rounded-[10px] border border-border p-4 text-right hover:text-accent">
          <span className="text-xs font-bold tracking-[1px] text-muted">Below In The Stack · #{neighbors.below.position} →</span>
          <span className="mt-1 truncate text-[15px] font-bold">{neighbors.below.title}</span>
        </Link>
      ) : <span className="flex-1" />}
    </nav>
  );
}

// The full story summary of one comic, on its own page.
export default function ComicStory() {
  const { id } = useParams();
  const [comic, setComic] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setComic(null);
    setError('');
    api.comic(id)
      .then((c) => current && setComic(c))
      .catch((err) => current && setError(err.status === 404 ? 'Comic not found' : "Couldn't load this comic."));
    return () => { current = false; };
  }, [id]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-10">
      <div className="flex items-center justify-between gap-4">
        <Link to={`/comics/${id}`} className="text-sm font-bold text-accent">← Back to Comic</Link>
        {comic && (
          <span className="text-xs font-bold tracking-[1px] text-muted">Story</span>
        )}
      </div>

      {error && <p className="mt-6 font-bold">{error}</p>}

      {comic && (
        <article className="mt-6">
          <div className="flex items-center gap-5">
            <Cover comic={comic} className="h-28 w-20 shrink-0 rounded-[10px]" />
            <div className="min-w-0">
              <h1 className="text-[30px] leading-tight font-extrabold tracking-[-1px]">{comic.title}</h1>
              <p className="mt-0.5 text-[15px] text-muted">by {comic.author}</p>
            </div>
            <StackBadge position={comic.position} className="ml-auto shrink-0" />
          </div>

          <div className="mt-8 rounded-[10px] bg-surface p-6 sm:p-8">
            <h2 className="text-xs font-bold tracking-[1px] text-muted">The Story</h2>
            <p className="mt-3 max-w-prose text-[16px] leading-relaxed text-soft">
              {comic.story || 'The full story summary is not available yet.'}
            </p>
          </div>

          {comic.description && (
            <p className="mt-6 max-w-prose text-sm leading-relaxed text-muted">{comic.description}</p>
          )}
          <StackNeighbors comic={comic} />
        </article>
      )}
    </main>
  );
}
