import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import ComicCard from '../../components/ComicCard.jsx';

// One publisher's comics, newest release first.
export default function PublisherDetails() {
  const { name } = useParams();
  const publisher = decodeURIComponent(name);
  const [comics, setComics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    api.comics()
      .then((c) => current && setComics(c))
      .catch(() => current && setError("Couldn't load this publisher's comics."));
    return () => { current = false; };
  }, [publisher]);

  const list = (comics ?? []).filter((c) => c.publisher === publisher).sort((a, b) => b.release_year - a.release_year);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-10">
      <Link to="/publishers" className="text-sm font-bold text-accent">← Back to Publishers</Link>
      <h1 className="mt-4 text-[34px] font-extrabold tracking-[-1px]">{publisher}</h1>
      <p className="mt-1 text-[15px] text-muted">
        {list.length} {list.length === 1 ? 'comic' : 'comics'} in the catalog.
      </p>
      {error && <p className="mt-6 text-danger">{error}</p>}
      {list.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((c) => <ComicCard key={c.id} comic={c} />)}
        </div>
      )}
      {comics && list.length === 0 && <p className="mt-6 text-muted">No comics from this publisher yet.</p>}
    </main>
  );
}
