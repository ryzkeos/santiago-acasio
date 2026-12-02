import { useParams } from 'react-router-dom';
import { useFlow, FlowPage } from '../../components/ComicFlow.jsx';

// Step 3 — Characters: the real cast, each with their role in the story.
export default function FlowCharacters() {
  const { id } = useParams();
  const flow = useFlow(id);
  const { comic } = flow;
  const cast = comic?.characters ?? [];

  return (
    <FlowPage {...flow} step={2}>
      <div className="mt-8">
        <h2 className="text-xs font-bold tracking-[1px] text-muted">
          The Characters {cast.length > 0 && `· ${cast.length}`}
        </h2>
        {comic && cast.length === 0 && (
          <p className="mt-4 text-[15px] text-muted">The character list is not available yet.</p>
        )}
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {cast.map((c) => (
            <li key={c.name} className="rounded-[12px] border border-border bg-raised p-4">
              <p className="text-[15px] font-extrabold">{c.name}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{c.role}</p>
            </li>
          ))}
        </ul>
      </div>
    </FlowPage>
  );
}
