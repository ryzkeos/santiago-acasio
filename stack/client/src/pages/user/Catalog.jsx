import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import ComicCard from '../../components/ComicCard.jsx';
import FilterBar, { CategorySelect } from '../../components/FilterBar.jsx';
import RecentPanel from '../../components/RecentPanel.jsx';

// Filters live in the URL (?q=&genre=&category=), so the header search and links can set them.
export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const genre = params.get('genre') ?? '';
  const category = params.get('category') ?? '';

  const [genres, setGenres] = useState([]);
  const [categories, setCategories] = useState([]);
  const [comics, setComics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.genres().then(setGenres).catch(() => {});
    api.categories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    let current = true;
    api.comics({ q, genre, category })
      .then((list) => current && (setComics(list), setError('')))
      .catch(() => current && setError("Couldn't load comics. Is the API running?"));
    return () => { current = false; };
  }, [q, genre, category]);

  const setFilter = (key, id) => {
    const next = new URLSearchParams(params);
    if (id) next.set(key, id); else next.delete(key);
    setParams(next);
  };

  const filtered = q || genre || category;

  return (
    // Desktop: fills the space under the header; the filter column and the comic grid scroll on their own.
    // Phone: one column that scrolls with the page.
    <div className="flex flex-col md:h-full md:flex-row">
      <FilterBar genres={genres} value={genre} onChange={setFilter} />
      <main className="flex min-w-0 flex-1 flex-col gap-6 px-4 py-8 sm:px-10 md:overflow-y-auto">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[34px] font-extrabold tracking-[-1px]">The Stack</h1>
            <p className="mt-1 text-[15px] text-muted">
              {comics && comics.length > 0 && (filtered
                ? `${comics.length} ${comics.length === 1 ? 'match' : 'matches'}, in stack order.`
                : `${comics.length} comics, newest on top. Numbers show each comic's position in the stack.`)}
            </p>
          </div>
          <CategorySelect categories={categories} value={category} onChange={setFilter} />
        </div>

        <RecentPanel />

        {error && <p className="text-danger">{error}</p>}

        {comics && comics.length === 0 && (
          <div className="rounded-[10px] bg-surface px-6 py-12 text-center">
            <p className="font-bold">{filtered ? 'No matches' : 'No comics yet'}</p>
            <p className="mt-1 text-sm text-muted">
              {filtered ? 'Try another search or clear the filters.' : 'An admin can add the first comic.'}
            </p>
          </div>
        )}

        {comics && comics.length > 0 && (
          <div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {comics.map((c) => <ComicCard key={c.id} comic={c} />)}
          </div>
        )}
      </main>
    </div>
  );
}
