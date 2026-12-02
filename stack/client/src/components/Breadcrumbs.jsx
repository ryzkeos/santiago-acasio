import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api/client.js';

// Breadcrumb trails rendered as a thin bar right below the header, on every user page.
// Trail shape depends on where you are: the flow pages get All Books › Comic › Step;
// section pages get All Books › Section; everything else is All Books › This Page.
const SECTION_LABELS = {
  '/stack': 'The Stack',
  '/genres': 'Genres',
  '/publishers': 'Publishers',
  '/authors': 'Authors',
  '/decades': 'Decades',
  '/timeline': 'Timeline',
  '/pile': 'Reading Pile',
  '/finished': 'Finished',
};

const STEP_LABELS = ['', 'Information', 'Synopsis', 'Characters', 'Summary'];

export default function Breadcrumbs() {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);

  // The comic flow: /comics/:id and /comics/:id/<step>
  if (parts[0] === 'comics' && parts[1]) {
    return <ComicTrail id={parts[1]} step={parts[2]} />;
  }

  if (parts.length === 0) return null; // the catalog is home; no trail

  // Section pages: /stack, /genres, /publishers/:name, /authors/:name, /decades …
  const first = `/${parts[0]}`;
  const base = SECTION_LABELS[first] ?? parts[0].replace(/^\w/, (c) => c.toUpperCase());
  const trail = [{ to: '/', label: 'All Books' }];
  if (parts.length === 1) {
    trail.push({ label: base });
  } else {
    trail.push({ to: first, label: base });
    trail.push({ label: decodeURIComponent(parts.slice(1).join('/')).replace(/^\w/, (c) => c.toUpperCase()) });
  }
  return <Trail trail={trail} />;
}

// The trail for a comic flow page: All Books › Title › Step, with live prev/next peeking.
function ComicTrail({ id, step }) {
  const [comic, setComic] = useState(null);
  useEffect(() => {
    let current = true;
    api.comic(id).then((c) => current && setComic(c)).catch(() => current && setComic(null));
    return () => { current = false; };
  }, [id]);

  const trail = [{ to: '/', label: 'All Books' }];
  if (comic) trail.push({ to: `/comics/${id}`, label: comic.title });
  if (step) trail.push({ label: STEP_LABELS[stepSuffix(step)] ?? step });

  return (
    <div className="border-b border-border bg-surface/60">
      <Trail trail={trail} />
    </div>
  );
}

function stepSuffix(suffix) {
  const map = { synopsis: 1, characters: 2, summary: 3 };
  return map[suffix] ?? 0;
}

function Trail({ trail }) {
  return (
    <nav aria-label="Trail" className="mx-auto flex w-full max-w-5xl items-center gap-2 overflow-x-auto px-4 py-2 text-[13px] font-bold sm:px-10">
      {trail.map((part, i) => (
        <span key={i} className="flex shrink-0 items-center gap-2">
          {i > 0 && <span className="text-muted opacity-60">›</span>}
          {part.to && i < trail.length - 1
            ? <Link to={part.to} className="text-muted hover:text-accent">{part.label}</Link>
            : <span className={i === trail.length - 1 ? 'text-text' : 'text-muted'}>{part.label}</span>}
        </span>
      ))}
    </nav>
  );
}
