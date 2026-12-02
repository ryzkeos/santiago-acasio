import { useId } from 'react';

export default function Field({ label, labelHidden, hint, error, multiline, count, id: givenId, ...props }) {
  const generatedId = useId();
  const id = givenId ?? generatedId;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  const Control = multiline ? 'textarea' : 'input';

  return (
    <div className="field">
      <label className={labelHidden ? 'sr-only' : 'field__label'} htmlFor={id}>{label}</label>
      <Control {...props} id={id} className="field__control" aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined} />
      {(hint || count !== undefined) && (
        <div className="field__meta">
          {hint && <span className="field__hint" id={`${id}-hint`}>{hint}</span>}
          {count !== undefined && <span className="field__count">{count} / {props.maxLength}</span>}
        </div>
      )}
      {error && <p className="field__error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}
