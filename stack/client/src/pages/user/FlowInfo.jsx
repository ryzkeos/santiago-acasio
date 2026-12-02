import { Link, useParams } from 'react-router-dom';
import Cover from '../../components/Cover.jsx';
import { useFlow, FlowPage, paragraphs, readMinutes } from '../../components/ComicFlow.jsx';
import { useStacks } from '../../context/StackContext.jsx';

// Step 1 — Information: the comic at a glance, with the fact grid and actions.
export default function FlowInfo() {
  const { id } = useParams();
  const flow = useFlow(id);
  const { comic } = flow;
  const { pile } = useStacks();
  const inPile = comic && pile.has(comic.id);

  const fields = comic && [
    ['Author', comic.author],
    ['Publisher', comic.publisher, `/publishers/${encodeURIComponent(comic.publisher)}`],
    ['Genre', comic.genre, `/?genre=${comic.genre_id}`],
    ['Category', comic.category, `/?category=${comic.category_id}`],
    ['Release Year', comic.release_year],
    ['Stack Position', `#${comic.position} of ${flow.total}`],
  ];

  return (
    <FlowPage {...flow} step={0}>
      <div className="mt-8 flex flex-col gap-8 md:flex-row">
        <Cover comic={comic} className="aspect-[2/3] w-full shrink-0 rounded-[10px] md:w-64" />
        <div className="flex-1">
          {comic?.description && (
            <section aria-label="About This Comic">
              <h2 className="text-xs font-bold tracking-[1px] text-muted">
                About This Comic <span className="ml-1 opacity-70">· {readMinutes(comic.description)} Min Read</span>
              </h2>
              {paragraphs(comic.description).map((p, i) => (
                <p key={i} className={`mt-3 max-w-prose leading-relaxed ${i === 0 ? 'text-[17px] font-semibold text-text' : 'text-[15px] text-soft'}`}>{p}</p>
              ))}
            </section>
          )}

          <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-1 rounded-[12px] bg-surface p-5 sm:grid-cols-2">
            {(fields ?? []).map(([label, value, to]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 border-b border-border py-2 last:border-0">
                <dt className="text-xs font-bold tracking-[1px] text-muted">{label}</dt>
                <dd className="truncate text-right text-sm font-bold">
                  {to ? <Link to={to} className="hover:text-accent">{value}</Link> : value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => pile.add(comic)}
              disabled={inPile}
              className="h-11 rounded-[10px] bg-accent px-5 text-sm font-bold text-bg disabled:bg-surface disabled:text-muted"
            >
              {inPile ? 'In Your Reading Pile' : 'Add to Reading Pile'}
            </button>
          </div>
        </div>
      </div>
    </FlowPage>
  );
}
