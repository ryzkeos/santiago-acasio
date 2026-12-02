// Stack position badge: "#1 TOP" for the top item, "#2", "#3", … below it.
export default function StackBadge({ position, className = '' }) {
  const top = position === 1;
  return (
    <span
      className={`rounded-[6px] bg-bg px-2 py-[3px] text-xs font-extrabold ${top ? 'text-accent' : 'text-text'} ${className}`}
    >
      #{position}{top && ' TOP'}
    </span>
  );
}
