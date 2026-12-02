import { useId, useLayoutEffect, useRef } from 'react';

export default function Dialog({ title, onClose, children, actions, busy = false, trigger }) {
  const ref = useRef(null);
  const pointerStartedOutside = useRef(false);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    const previous = trigger ?? document.activeElement;
    dialog.showModal();
    dialog.querySelector('[data-initial-focus]')?.focus();

    return () => {
      dialog.close();
      requestAnimationFrame(() => {
        if (document.querySelector('dialog[open]')) return;
        const target = previous?.isConnected && !previous.matches(':disabled')
          ? previous
          : document.querySelector('[data-dialog-return-focus]:not(:disabled)');
        target?.focus();
      });
    };
  }, [trigger]);

  function outside(event) {
    const { left, right, top, bottom } = ref.current.getBoundingClientRect();
    return event.target === ref.current && (
      event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom
    );
  }

  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      onPointerDown={(event) => { pointerStartedOutside.current = outside(event); }}
      onClick={(event) => { if (!busy && pointerStartedOutside.current && outside(event)) onClose(); }}>
      <h2 id={titleId} className="dialog__title">{title}</h2>
      {children}
      <div className="dialog__actions">{actions}</div>
    </dialog>
  );
}
