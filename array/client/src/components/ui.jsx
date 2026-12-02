// Shared UI pieces for the Teal Cards design. Class lists come from SPEC.md → Design direction.

export function Card({ className = '', children }) {
  return <section className={`flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm short:gap-2.5 short:p-3.5 ${className}`}>{children}</section>;
}

// Heading row: optional icon badge, title, optional subtitle, and a right-hand slot (children, or a small meta string).
export function CardTitle({ title, subtitle, icon, meta, children }) {
  return (
    <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2 short:min-h-8">
      <div className="flex items-center gap-3.5">
        {icon && <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-accent short:size-8">{icon}</div>}
        <div>
          <h2 className="text-xl font-bold leading-tight tracking-tight short:text-lg">{title}</h2>
          {subtitle && <p className="text-sm text-ink-3 short:hidden">{subtitle}</p>}
        </div>
      </div>
      {children ?? (meta && <span className="text-sm text-ink-3">{meta}</span>)}
    </div>
  );
}

// A small rounded label, for example "Available slots 13 / 14".
export function Pill({ children, className = '' }) {
  return (
    <span className={`inline-flex h-10 items-center gap-2.5 whitespace-nowrap rounded-lg border border-tint-line bg-tint px-4 short:h-8 text-sm font-medium ${className}`}>
      {children}
    </span>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium text-ink short:gap-1">
      <span className="flex items-center justify-between">
        {label}
        {hint && <span className="text-xs font-normal text-ink-3">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  'h-[clamp(2.75rem,calc(4.3vh_+_0.6rem),3.5rem)] w-full rounded-lg border border-line-strong bg-surface px-4 text-[15px] short:h-9 font-normal text-ink placeholder:text-ink-3 focus:outline-2 focus:outline-accent';

const buttonVariants = {
  primary: 'bg-accent text-white hover:bg-accent-hover',
  secondary: 'border border-accent bg-surface text-accent hover:bg-tint',
};

export function Button({ variant = 'primary', className = '', children, ...props }) {
  return (
    <button
      className={`inline-flex h-[clamp(2.75rem,calc(4.3vh_+_0.6rem),3.5rem)] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-[15px] short:h-9 font-semibold disabled:opacity-50 ${buttonVariants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

// Status message shown inside the header banner (staff dashboard). Same messages as StatusBar.
export function StatusPill({ message, kind = 'success' }) {
  if (!message) return null;
  return (
    <div role="status" aria-live="polite" className="flex w-full max-w-xl items-center gap-2.5 rounded-lg bg-surface lg:w-auto px-4 py-2 text-sm shadow-sm">
      <span className={`size-2 shrink-0 rounded-full ${kind === 'error' ? 'bg-danger-dot' : 'bg-success-dot'}`} />
      <span className={kind === 'error' ? 'text-danger' : 'text-ink'}>{message}</span>
    </div>
  );
}

export function StatusBar({ message, kind = 'success' }) {
  if (!message) return null;
  return (
    <div role="status" aria-live="polite" className="col-span-12 flex h-10 items-center gap-2.5 rounded-xl border border-line bg-surface px-5 text-sm shadow-sm short:h-8">
      <span className={`size-2 rounded-full ${kind === 'error' ? 'bg-danger-dot' : 'bg-success-dot'}`} />
      <span className={kind === 'error' ? 'text-danger' : 'text-ink'}>{message}</span>
    </div>
  );
}
