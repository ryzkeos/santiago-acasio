import { Link } from 'react-router-dom';
import { useStacks } from '../context/StackContext.jsx';
import StackBadge from './StackBadge.jsx';

// Recently viewed (recentStack) as one row under the catalog heading, last comic viewed first (#1 TOP).
// Hidden until a comic has been opened.
export default function RecentPanel() {
  const { recent } = useStacks();
  if (recent.size === 0) return null;

  return (
    <section aria-label="Recently viewed" className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <span className="text-xs font-bold tracking-[1px] text-muted">RECENTLY VIEWED</span>
        <button type="button" onClick={recent.clear} className="text-xs font-bold text-danger">
          Clear
        </button>
      </div>
      <ol className="flex gap-2 overflow-x-auto pb-1">
        {recent.items.map((c, i) => (
          <li key={c.id} className="shrink-0">
            <Link to={`/comics/${c.id}`} className="flex h-10 items-center gap-2 rounded-lg bg-surface px-2.5 hover:text-accent">
              <StackBadge position={i + 1} className="shrink-0" />
              <span className="max-w-40 truncate text-sm font-semibold">{c.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
