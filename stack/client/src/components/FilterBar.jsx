const label = 'text-xs font-bold tracking-[1px] text-muted';

// Left column: the genre list in stack order (top first). value = genre id string ('' = all).
export default function FilterBar({ genres, value, onChange }) {
  const genreButton = (id, name) => {
    const selected = value === id;
    return (
      <li key={id || 'all'}>
        <button
          type="button"
          aria-pressed={selected}
          onClick={() => onChange('genre', id)}
          className={`flex min-h-9 w-full items-center rounded-lg px-2.5 text-left text-sm font-semibold ${
            selected ? 'bg-accent-soft text-accent' : 'hover:bg-surface'
          }`}
        >
          {name}
        </button>
      </li>
    );
  };

  return (
    <aside className="border-border px-4 pt-6 sm:px-10 md:w-[250px] md:shrink-0 md:overflow-y-auto md:border-r md:py-8 md:pr-6">
      <div className="flex flex-col gap-1.5">
        <div className={label}>GENRE</div>
        <ul className="flex flex-wrap gap-1 md:flex-col">
          {genreButton('', 'All genres')}
          {genres.map((g) => genreButton(String(g.id), g.name))}
        </ul>
      </div>
    </aside>
  );
}

// Category dropdown, in stack order (top first). Sits beside the catalog heading.
export function CategorySelect({ categories, value, onChange }) {
  return (
    <label className={`flex w-full flex-col gap-1.5 sm:w-56 ${label}`}>
      CATEGORY
      <select
        value={value}
        onChange={(e) => onChange('category', e.target.value)}
        className="h-11 rounded-[10px] border border-border bg-bg px-2.5 text-sm font-semibold tracking-normal text-text"
      >
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
    </label>
  );
}
