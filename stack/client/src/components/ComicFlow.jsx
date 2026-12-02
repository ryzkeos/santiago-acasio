import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import StackBadge from './StackBadge.jsx';

// The reading flow for one comic: Information → Synopsis → Characters → Summary.
// Previous/Next walks this flow, then rolls over to the next comic in the stack,
// until the very end of the stack page.
export const STEPS = [
  ['', 'Information'],
  ['/synopsis', 'Synopsis'],
  ['/characters', 'Characters'],
  ['/summary', 'Summary'],
];


// Text helpers for the description and summary pages.
export const readMinutes = (text) => Math.max(1, Math.ceil((text?.trim().split(/\s+/).length ?? 0) / 200));

// Break copy into readable paragraphs: honour blank lines, else group sentences three at a time.
export function paragraphs(text) {
  const blocks = (text ?? '').split(/\n\s*\n|\n/).map((b) => b.trim()).filter(Boolean);
  if (blocks.length > 1) return blocks;
  const sentences = (blocks[0] ?? '').match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [];
  const out = [];
  for (let i = 0; i < sentences.length; i += 3) out.push(sentences.slice(i, i + 3).join('').trim());
  return out.filter(Boolean);
}

export function Chips({ items }) {
  return (
    <ul className="mt-5 flex flex-wrap gap-2">
      {items.filter(([, v]) => v).map(([k, v]) => (
        <li key={k} className="rounded-full border border-border bg-raised px-3 py-1 text-xs font-bold text-soft">
          <span className="mr-1.5 text-muted">{k}</span>{v}
        </li>
      ))}
    </ul>
  );
}

export const stepPath = (id, i) => `/comics/${id}${STEPS[i][0]}`;

export function useFlow(id) {
  const [comic, setComic] = useState(null);
  const [all, setAll] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setComic(null);
    setError('');
    api.comic(id)
      .then((c) => current && setComic(c))
      .catch((err) => current && setError(err.status === 404 ? 'Comic not found' : "Couldn't load this comic."));
    api.comics()
      .then((list) => current && setAll(list))
      .catch(() => current && setAll([]));
    return () => { current = false; };
  }, [id]);

  const order = useMemo(() => [...(all ?? [])].sort((a, b) => a.position - b.position), [all]);
  const idx = order.findIndex((c) => c.id === Number(id));
  return {
    comic,
    error,
    loading: !comic && !error,
    total: order.length,
    prev: idx > 0 ? order[idx - 1] : null,
    next: idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null,
  };
}

// The flow header: cover, position badge, and the four steps as a progress rail.
export function FlowHead({ comic, step }) {
  return (
    <header className="mt-6">
      <div className="flex items-center gap-5">
        {comic && (
          <>
            <h1 className="min-w-0 flex-1 text-[32px] leading-tight font-extrabold tracking-[-1px]">
              {comic.title}
              <span className="mt-0.5 block text-[15px] font-medium text-muted">by {comic.author}</span>
            </h1>
            <StackBadge position={comic.position} className="shrink-0" />
          </>
        )}
      </div>
      <ol className="mt-6 flex items-center gap-2">
        {STEPS.map(([suffix, label], i) => {
          const state = i === step ? 'now' : i < step ? 'done' : 'todo';
          return (
            <li key={label} className="min-w-0 flex-1">
              <Link
                to={stepPath(comic?.id ?? ':id', i)}
                className={`block rounded-[10px] border px-3 py-2 text-center text-[13px] font-bold transition-colors ${
                  state === 'now'
                    ? 'border-accent bg-accent-soft text-accent'
                    : state === 'done'
                      ? 'border-border bg-surface text-text hover:bg-active'
                      : 'border-border bg-raised text-muted hover:text-text'
                }`}
              >
                <span className="mr-1.5 opacity-60">{i + 1}</span>
                {label}
              </Link>
            </li>
          );
        })}
      </ol>
    </header>
  );
}

// Previous / Next: steps through the flow, then comics in stack order. The last
// Next on the last comic's last step ends the walk at the stack page.
export function FlowNav({ id, step, prev, next, total }) {
  const prevTarget = step > 0
    ? { to: stepPath(id, step - 1), label: STEPS[step - 1][1] }
    : prev
      ? { to: stepPath(prev.id, STEPS.length - 1), label: prev.title }
      : { to: '/', label: 'All Books' };
  const atEnd = step === STEPS.length - 1 && !next;
  const nextTarget = step < STEPS.length - 1
    ? { to: stepPath(id, step + 1), label: STEPS[step + 1][1] }
    : next
      ? { to: stepPath(next.id, 0), label: next.title }
      : { to: '/stack', label: 'End of Stack' };

  const cls = 'flex min-w-0 max-w-[48%] shrink flex-col rounded-[12px] border border-border bg-raised px-4 py-3 hover:bg-active hover:text-accent';
  return (
    <nav className="mt-10 flex items-stretch justify-between gap-3 border-t border-border pt-6">
      <Link to={prevTarget.to} className={`${cls} items-start text-left`}>
        <span className="text-xs font-bold tracking-[1px] text-muted">← Previous</span>
        <span className="mt-0.5 max-w-full truncate text-[15px] font-bold">{prevTarget.label}</span>
      </Link>
      <span className="hidden min-w-0 flex-1 items-center justify-center self-center truncate text-center text-xs font-bold tracking-[1px] text-muted sm:flex">
        {total ? `In The Stack · ${total} Comics` : ''}
      </span>
      <Link to={nextTarget.to} className={`${cls} items-end text-right`}>
        <span className="text-xs font-bold tracking-[1px] text-muted">
          {atEnd ? 'Finished The Flow · View' : 'Next'} →
        </span>
        <span className="mt-0.5 max-w-full truncate text-[15px] font-bold">{nextTarget.label}</span>
      </Link>
    </nav>
  );
}

// Page frame for a flow step: heading, content, prev/next.
export function FlowPage({ comic, error, loading, step, total, prev, next, children }) {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-10">
      {error && <p className="mt-6 font-bold">{error}</p>}
      {loading && <p className="mt-6 text-muted">Loading…</p>}
      {comic && (
        <article>
          <FlowHead comic={comic} step={step} />
          {children}
          <FlowNav id={comic.id} step={step} prev={prev} next={next} total={total} />
        </article>
      )}
    </main>
  );
}
