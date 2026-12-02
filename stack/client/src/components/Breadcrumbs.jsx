import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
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

const STEP_LABELS = {
  synopsis: 'Synopsis',
  characters: 'Characters',
  summary: 'Summary',
  story: 'Story',
};

export default function Breadcrumbs() {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);

  // The comic pages: /comics/:id, /comics/:id/<step>, and the same under /details/:id.
  if ((parts[0] === 'comics' || parts[0] === 'details') && parts[1]) {
    return <ComicTrail base={parts[0]} id={parts[1]} step={parts[2]} />;
  }

  // Section pages: /stack, /genres, /publishers/:name, /authors/:name, /decades …
  const trail = [{ to: '/', label: 'All Books' }];
  if (parts.length === 0) {
    return <Trail trail={[{ label: 'All Books' }]} />; // home: single crumb, no link
  } else {
    const first = `/${parts[0]}`;
    const base = SECTION_LABELS[first] ?? decodeURIComponent(parts[0]).replace(/^\w/, (c) => c.toUpperCase());
    if (parts.length === 1) {
      trail.push({ label: base });
    } else {
      trail.push({ to: first, label: base });
      trail.push({ label: decodeURIComponent(parts.slice(1).join('/')).replace(/^\w/, (c) => c.toUpperCase()) });
    }
  }
  return <Trail trail={trail} />;
}

// The trail for a comic page: All Books › Title › Step.
function ComicTrail({ base, id, step }) {
  const [comic, setComic] = useState(null);
  useEffect(() => {
    let current = true;
    api.comic(id).then((c) => current && setComic(c)).catch(() => current && setComic(null));
    return () => { current = false; };
  }, [id]);

  const root = { to: '/', label: 'All Books' };
  const trail = comic
    ? [root, { to: `/${base}/${id}`, label: comic.title }]
    : [root];
  if (step) trail.push({ label: STEP_LABELS[step] ?? step });
  return <Trail trail={trail} />;
}

function Trail({ trail }) {
  return (
    <div className="border-b border-border bg-surface">
      <nav aria-label="Trail" className="mx-auto flex w-full max-w-5xl items-center gap-2 overflow-x-auto px-4 py-2 text-[13px] font-bold sm:px-10">
        {trail.map((part, i) => {
          const last = i === trail.length - 1;
          return (
            <span key={i} className="flex shrink-0 items-center gap-2">
              {i > 0 && <span className="text-muted opacity-60">›</span>}
              {part.to && !last
                ? <Link to={part.to} className="text-muted hover:text-accent">{part.label}</Link>
                : <span className={last ? 'text-text' : 'text-muted'}>{part.label}</span>}
            </span>
          );
        })}
      </nav>
    </div>
  );
}
