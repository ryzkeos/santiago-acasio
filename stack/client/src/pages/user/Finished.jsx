import { Link } from 'react-router-dom';
import Cover from '../../components/Cover.jsx';
import StackBadge from '../../components/StackBadge.jsx';
import { useFinishedPile } from '../../hooks/useFinishedPile.js';

// Finished pile (finishedStack): top = the comic you finished most recently.
// Filled by "Mark as Finished" on a comic's page, which pops it off the reading pile.
export default function Finished() {
  const { items, count, clear } = useFinishedPile();
  const empty = count() === 0;

  const when = (ts) => {
    const days = Math.floor((Date.now() - ts) / 86400000);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return `${days} days ago`;
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] font-extrabold tracking-[-1px]">Finished</h1>
          <p className="mt-1 text-[15px] text-muted">
            {empty ? 'Nothing here yet.' : `${count()} ${count() === 1 ? 'comic' : 'comics'} finished, latest on top.`}
          </p>
        </div>
        {!empty && (
          <button type="button" onClick={clear} className="h-11 rounded-[10px] bg-surface px-4 text-sm font-bold text-danger">
            Clear
          </button>
        )}
      </div>

      {empty ? (
        <div className="mt-6 rounded-[10px] bg-surface px-6 py-12 text-center">
          <p className="font-bold">Nothing finished yet</p>
          <p className="mt-1 text-sm text-muted">Open a comic and choose "Mark as Finished".</p>
        </div>
      ) : (
        <ol className="mt-6 flex flex-col gap-3">
          {items.map((c, i) => (
            <li key={c.id}>
              <Link to={`/comics/${c.id}`} className="flex items-center gap-4 rounded-[10px] border border-border p-3 hover:text-accent">
                <StackBadge position={i + 1} className="shrink-0" />
                <Cover comic={c} className="h-20 w-14 shrink-0 rounded-[6px]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold">{c.title}</span>
                  <span className="block truncate text-[13px] text-muted">{c.author} · finished {when(c.finishedAt)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
