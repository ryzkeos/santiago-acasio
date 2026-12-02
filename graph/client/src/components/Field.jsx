export default function Field({ id, label, optional = false, value, onChange, className = '', ...inputProps }) {
  return (
    <div className={`field ${className}`}>
      <label className="field-label" htmlFor={id}>
        {label}
        {optional && <span className="field-optional"> (optional)</span>}
      </label>
      <input
        id={id}
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={inputProps.maxLength ?? 80}
        {...inputProps}
      />
    </div>
  );
}
