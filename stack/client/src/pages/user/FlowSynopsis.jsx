import { useParams } from 'react-router-dom';
import { useFlow, FlowPage } from '../../components/ComicFlow.jsx';

// Step 2 — Synopsis: the short, catalog-style pitch of the story.
export default function FlowSynopsis() {
  const { id } = useParams();
  const flow = useFlow(id);
  const { comic } = flow;

  return (
    <FlowPage {...flow} step={1}>
      <div className="mt-8 rounded-[12px] bg-surface p-6 sm:p-10">
        <h2 className="text-xs font-bold tracking-[1px] text-muted">The Synopsis</h2>
        <p className="mt-4 max-w-prose text-[19px] leading-relaxed text-soft">
          {comic?.description || 'The synopsis is not available yet.'}
        </p>
        {comic?.story && (
          <p className="mt-6 max-w-prose border-l-2 border-accent pl-4 text-sm leading-relaxed text-muted">
            The story continues — Characters and the full Summary are the next pages of the flow.
          </p>
        )}
      </div>
    </FlowPage>
  );
}
