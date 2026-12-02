import { useEffect } from 'react';

// Centered dialog over a dim backdrop. Closes on Esc or a click outside the box.
export default function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="print-area max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

// One "label ........ value" line used by the dialog and the receipt.
export function Row({ label, value, strong = false }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-1.5 text-sm">
      <dt className="text-ink-3">{label}</dt>
      <dd className={`text-right ${strong ? 'text-lg font-extrabold text-accent' : 'font-semibold'}`}>{value}</dd>
    </div>
  );
}
