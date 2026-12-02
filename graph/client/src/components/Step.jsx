// A numbered group inside a form panel.
export default function Step({ n, title, children }) {
  return (
    <section className="step" aria-label={title}>
      <div className="step-head">
        <span className="step-num" aria-hidden="true">{n}</span>
        <span className="step-title">{title}</span>
      </div>
      {children}
    </section>
  );
}
