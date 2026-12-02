import { useParams } from 'react-router-dom';
import { useFlow, FlowPage, Chips, paragraphs, readMinutes } from '../../components/ComicFlow.jsx';

// Step 2 — Synopsis: the short, catalog-style pitch of the story.
export default function FlowSynopsis() {
  const { id } = useParams();
  const flow = useFlow(id);
  const { comic } = flow;
  const [lead, ...rest] = paragraphs(comic?.description);

  return (
    <FlowPage {...flow} step={1}>
      <div className="mt-8 rounded-[12px] bg-surface p-6 sm:p-10">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xs font-bold tracking-[1px] text-muted">The Synopsis</h2>
          {lead && <span className="text-xs font-bold text-muted">{readMinutes(comic.description)} Min Read</span>}
        </div>
        {lead ? (
          <>
            <p className="mt-4 max-w-prose text-[20px] leading-relaxed font-semibold text-text">{lead}</p>
            {rest.map((p, i) => (
              <p key={i} className="mt-4 max-w-prose text-[16px] leading-relaxed text-soft">{p}</p>
            ))}
          </>
        ) : (
          <p className="mt-4 text-[16px] text-muted">The synopsis is not available yet.</p>
        )}
        {comic && (
          <Chips items={[['Genre', comic.genre], ['Category', comic.category], ['Year', comic.release_year], ['Publisher', comic.publisher]]} />
        )}
        {comic?.story && (
          <p className="mt-6 max-w-prose border-l-2 border-accent pl-4 text-sm leading-relaxed text-muted">
            Want the details? Characters and the full Summary are the next pages.
          </p>
        )}
      </div>
    </FlowPage>
  );
}
