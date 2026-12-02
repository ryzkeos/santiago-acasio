import { useParams } from 'react-router-dom';
import Cover from '../../components/Cover.jsx';
import { useFlow, FlowPage, STEPS } from '../../components/ComicFlow.jsx';

// Step 4 — Summary: the full story, the deepest step of the flow.
export default function FlowSummary() {
  const { id } = useParams();
  const flow = useFlow(id);
  const { comic } = flow;

  return (
    <FlowPage {...flow} step={3}>
      <div className="mt-8 flex flex-col gap-6 sm:flex-row">
        <Cover comic={comic} className="hidden aspect-[2/3] w-40 shrink-0 rounded-[10px] sm:block" />
        <div className="min-w-0 flex-1 rounded-[12px] bg-surface p-6 sm:p-8">
          <h2 className="text-xs font-bold tracking-[1px] text-muted">The Full Summary</h2>
          <p className="mt-4 max-w-prose text-[16px] leading-relaxed text-soft">
            {comic?.story || 'The full story summary is not available yet.'}
          </p>
          <p className="mt-6 border-t border-border pt-4 text-[13px] text-muted">
            End of the flow for this comic — Next continues to the next comic in the stack,
            or the stack page at the very end.
          </p>
        </div>
      </div>
    </FlowPage>
  );
}
