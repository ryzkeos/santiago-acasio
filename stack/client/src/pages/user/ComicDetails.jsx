import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import StackBadge from '../../components/StackBadge.jsx';
import Cover from '../../components/Cover.jsx';
import { useStacks } from '../../context/StackContext.jsx';

export default function ComicDetails() {
  const { id } = useParams();
  const [comic, setComic] = useState(null);
  const [error, setError] = useState('');
  const { recent, pile, finished } = useStacks();

  useEffect(() => {
    let current = true;
    setComic(null);
    setError('');
    api.comic(id)
      .then((c) => current && setComic(c))
      .catch((err) => current && setError(err.status === 404 ? 'Comic not found' : "Couldn't load this comic."));
    return () => { current = false; };
  }, [id]);

  // A successful view goes on top of Recently viewed.
  useEffect(() => {
    if (comic) recent.view(comic);
  }, [comic]); // eslint-disable-line react-hooks/exhaustive-deps

  const inPile = comic && pile.has(comic.id);

  const fields = comic && [
    ['Author', comic.author],
    ['Publisher', comic.publisher, `/publishers/${encodeURIComponent(comic.publisher)}`],
    ['Genre', comic.genre, `/?genre=${comic.genre_id}`],
    ['Category', comic.category, `/?category=${comic.category_id}`],
    ['Release year', comic.release_year],
    ['Stack Position', `#${comic.position}`, '/stack'],
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-10">
      <Link to="/" className="text-sm font-bold text-accent">← Back to Catalog</Link>

      {error && <p className="mt-6 font-bold">{error}</p>}

      {comic && (
        <div className="mt-6 flex flex-col gap-8 md:flex-row">
          <Cover comic={comic} className="aspect-[2/3] w-full shrink-0 rounded-[10px] md:w-80">
            <StackBadge position={comic.position} className="absolute top-3 left-3" />
          </Cover>
          <div className="flex-1">
            <h1 className="text-[34px] leading-tight font-extrabold tracking-[-1px]">{comic.title}</h1>
            <p className="mt-1 text-[15px] text-muted">by {comic.author}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => pile.add(comic)}
                disabled={inPile}
                className="h-11 rounded-[10px] bg-accent px-5 text-sm font-bold text-bg disabled:bg-surface disabled:text-muted"
              >
                {inPile ? 'In Your Reading Pile' : 'Add to Reading Pile'}
              </button>
              <button
                type="button"
                onClick={() => { if (inPile) pile.remove(comic.id); finished.finish(comic); }}
                className="h-11 rounded-[10px] border border-border bg-raised px-5 text-sm font-bold hover:bg-active"
              >
                Mark as Finished
              </button>
              <Link
                to={`/comics/${comic.id}/story`}
                className="flex h-11 items-center rounded-[10px] border border-border bg-raised px-5 text-sm font-bold hover:bg-active"
              >
                Read the Story
              </Link>
            </div>
            {comic.description && (
              <p className="mt-5 max-w-prose text-[15px] leading-relaxed text-soft">{comic.description}</p>
            )}
            <dl className="mt-6 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-3 border-t border-border pt-6">
              {fields.map(([k, v, to]) => (
                <div key={k} className="contents">
                  <dt className="text-xs font-bold tracking-[1px] text-muted">{k}</dt>
                  <dd className="text-[15px]">
                    {to ? (
                      <Link to={to} className="font-semibold text-accent hover:underline">{v}</Link>
                    ) : (
                      v
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            {!comic.description && <p className="mt-6 text-[15px] text-muted">No description yet.</p>}
          </div>
        </div>
      )}
    </main>
  );
}
