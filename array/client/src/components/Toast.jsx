import { useCallback, useEffect, useState } from 'react';

// Pop-up message at the bottom of the screen. Usage: const [toast, say] = useToast(); render {toast}; say('Saved.') or say(msg, 'error').
export function useToast() {
  const [t, setT] = useState(null);
  const say = useCallback((message, kind = 'success') => setT({ message, kind }), []);

  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => setT(null), 4000);
    return () => clearTimeout(id);
  }, [t]);

  const toast = t && (
    <div role="status" aria-live="polite" className="no-print pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
      <div className="pointer-events-auto flex max-w-full items-center gap-2.5 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm shadow-lg">
        <span className={`size-2 shrink-0 rounded-full ${t.kind === 'error' ? 'bg-danger-dot' : 'bg-success-dot'}`} />
        <span className={t.kind === 'error' ? 'text-danger' : 'text-ink'}>{t.message}</span>
      </div>
    </div>
  );
  return [toast, say];
}
