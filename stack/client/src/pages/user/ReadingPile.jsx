import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Cover from '../../components/Cover.jsx';
import StackBadge from '../../components/StackBadge.jsx';
import { useStacks } from '../../context/StackContext.jsx';

const button = 'h-11 rounded-[10px] px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40';

// Reading pile (readingStack): top = next comic to read. Read next pops + opens; Peek only looks.
export default function ReadingPile() {
  const { pile } = useStacks();
  const navigate = useNavigate();
  const [peeked, setPeeked] = useState(null);
  const empty = pile.size === 0;

  const readNext = () => {
    const comic = pile.readNext();
    if (comic) navigate(`/comics/${comic.id}`);
  };

  const clear = () => {
    pile.clear();
    setPeeked(null);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-10">
      <h1 className="text-[34px] font-extrabold tracking-[-1px]">Reading pile</h1>
      <p className="mt-1 text-[15px] text-muted">
        {empty ? 'Add comics from their details page.' : `${pile.size} to read. The top comic is the one you read next.`}
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" onClick={readNext} disabled={empty} className={`${button} bg-accent text-bg`}>
          Read next
        </button>
        <button type="button" onClick={() => setPeeked(pile.peek())} disabled={empty} className={`${button} bg-surface`}>
          Peek
        </button>
        <button type="button" onClick={clear} disabled={empty} className={`${button} bg-surface text-danger`}>
          Clear
        </button>
      </div>

      {peeked && !empty && (
        <p className="mt-4 rounded-[10px] bg-accent-soft px-4 py-3 text-sm">
          On top: <span className="font-bold">{pile.peek().title}</span> (still in the pile)
        </p>
      )}

      {empty ? (
        <div className="mt-6 rounded-[10px] bg-surface px-6 py-12 text-center">
          <p className="font-bold">Your pile is empty</p>
          <p className="mt-1 text-sm text-muted">Open a comic and choose "Add to reading pile".</p>
        </div>
      ) : (
        <ol className="mt-6 flex flex-col gap-2">
          {pile.items.map((c, i) => (
            <li key={c.id}>
              <Link to={`/comics/${c.id}`} className="flex items-center gap-4 rounded-[10px] border border-border p-3 hover:text-accent">
                <Cover comic={c} className="h-16 w-12 shrink-0 rounded-[6px]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-bold">{c.title}</div>
                  <div className="text-[13px] text-muted">{c.author}</div>
                </div>
                <StackBadge position={i + 1} className="shrink-0" />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
