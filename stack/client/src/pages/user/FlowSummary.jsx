import { useParams } from 'react-router-dom';
import Cover from '../../components/Cover.jsx';
import { useFlow, FlowPage, Chips, paragraphs, readMinutes } from '../../components/ComicFlow.jsx';

// Step 4 — Summary: the full story, the deepest step of the flow.
export default function FlowSummary() {
  const { id } = useParams();
  const flow = useFlow(id);
  const { comic } = flow;
  const [lead, ...rest] = paragraphs(comic?.story);

  return (
    <FlowPage {...flow} step={3}>
      <div className="mt-8 flex flex-col gap-6 sm:flex-row">
        <Cover comic={comic} className="hidden aspect-[2/3] w-40 shrink-0 rounded-[10px] sm:block" />
        <div className="min-w-0 flex-1 rounded-[12px] bg-surface p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-bold tracking-[1px] text-muted">The Full Summary</h2>
            {lead && <span className="text-xs font-bold text-muted">{readMinutes(comic.story)} Min Read</span>}
          </div>
          {lead ? (
            <>
              <p className="mt-4 max-w-prose text-[18px] leading-relaxed font-semibold text-text">{lead}</p>
              {rest.map((p, i) => (
                <p key={i} className="mt-4 max-w-prose text-[16px] leading-relaxed text-soft">{p}</p>
              ))}
            </>
          ) : (
            <p className="mt-4 text-[16px] text-muted">The full story summary is not available yet.</p>
          )}
          {comic && <Chips items={[['By', comic.author], ['Genre', comic.genre], ['Year', comic.release_year]]} />}
          <p className="mt-6 border-t border-border pt-4 text-[13px] text-muted">
            That is the end of this comic. Next opens the next comic in the stack.
          </p>
        </div>
      </div>
    </FlowPage>
  );
}
