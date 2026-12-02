// Visualizer step list (A-12, simplified): the pops/pushes a temp-stack remove or edit took.
// The step that removed or edited the target is highlighted.
export default function StepList({ steps, onClose }) {
  const counts = steps.reduce((n, s) => ({ ...n, [s.op]: (n[s.op] ?? 0) + 1 }), {});

  return (
    <aside aria-label="Stack steps" className="rounded-[10px] bg-surface p-4 lg:sticky lg:top-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-extrabold">Stack steps</h2>
        <button type="button" onClick={onClose} className="text-xs font-bold text-muted hover:text-text">Close</button>
      </div>
      <p className="mt-1 text-xs text-muted">
        {steps.length} steps: {counts.pop ?? 0} to temp, {(counts.remove ?? 0) + (counts.update ?? 0)} on the target, {counts.push ?? 0} back.
      </p>
      <ol className="mt-3 flex flex-col gap-1">
        {steps.map((step, i) => {
          const target = step.op === 'remove' || step.op === 'update';
          return (
            <li
              key={i}
              className={`flex gap-2 rounded-[6px] px-2 py-1.5 text-[13px] ${target ? 'bg-accent-soft font-bold text-accent' : ''}`}
            >
              <span className="w-5 shrink-0 text-right text-muted">{i + 1}.</span>
              <span>{step.text}</span>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
