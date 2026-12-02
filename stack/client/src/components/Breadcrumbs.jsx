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

const titleCase = (t) => t.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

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
    const base = SECTION_LABELS[first] ?? titleCase(decodeURIComponent(parts[0]));
    if (parts.length === 1) {
      trail.push({ label: base });
    } else {
      trail.push({ to: first, label: base });
      trail.push({ label: titleCase(decodeURIComponent(parts.slice(1).join('/'))) });
    }
  }
  return <Trail trail={trail} />;
}

// The trail for a comic page: All Books › Title › every step walked so far › current step.
// The walk accumulates in sessionStorage per comic: moving Information → Synopsis →
// Characters APPENDS each step, and going back to an earlier step truncates the walk there.
function ComicTrail({ base, id, step }) {
  const [comic, setComic] = useState(null);
  useEffect(() => {
    let current = true;
    api.comic(id).then((c) => current && setComic(c)).catch(() => current && setComic(null));
    return () => { current = false; };
  }, [id]);

  // The crumb for the page we're on right now.
  const current = {
    to: `/${base}/${id}${step ? `/${step}` : ''}`,
    label: step ? (STEP_LABELS[step] ?? titleCase(step)) : 'Information',
  };

  // Merge it into this comic's walked trail.
  const walk = (() => {
    let saved = [];
    try { saved = JSON.parse(sessionStorage.getItem(`trailWalk-${id}`)) ?? []; } catch { saved = []; }
    const seenAt = saved.findIndex((c) => c.to === current.to);
    const next = seenAt >= 0 ? saved.slice(0, seenAt + 1) : [...saved, current];
    sessionStorage.setItem(`trailWalk-${id}`, JSON.stringify(next));
    return next;
  })();

  const trail = [{ to: '/', label: 'All Books' }];
  if (comic) trail.push({ to: `/${base}/${id}`, label: comic.title });
  trail.push(...walk);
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
