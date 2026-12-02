import { useState } from 'react';
import Field from '../../components/Field.jsx';

function Relationship({ result }) {
  const { a, b, ancestor, distance, kind, route, upSteps } = result;
  const steps = distance === 1 ? 'step' : 'steps';
  let summary;
  switch (kind) {
    case 'same': summary = "That's the same character."; break;
    case 'ancestor': summary = <><strong>{a.name}</strong> is an ancestor of <strong>{b.name}</strong>, {distance} {steps} down.</>; break;
    case 'descendant': summary = <><strong>{a.name}</strong> descends from <strong>{b.name}</strong>, {distance} {steps} up.</>; break;
    default: summary = <>Closest shared ancestor: <strong>{ancestor.name}</strong>. {distance} {steps} apart:</>;
  }
  const routeText = route.map(({ name }, index) => index ? `${index <= upSteps ? '↑' : '↓'} ${name}` : name).join(' ');
  return <div className="relate-result"><p>{summary}</p><p className="relate-result__route">{routeText}</p></div>;
}

export default function RelatePanel({ result, error, onClearError, onCompare, busy }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  return (
    <section className="card relate" aria-labelledby="relate-heading">
      <h2 id="relate-heading">How Are They Related?</h2>
      <form className="form-stack" onSubmit={(event) => { event.preventDefault(); onCompare(a, b); }}>
        <div className="relate__inputs">
          <Field label="Character A" list="parent-options" value={a} readOnly={busy} autoComplete="off"
            onChange={(event) => { setA(event.target.value); onClearError('a'); }} error={error?.field === 'a' ? error.message : undefined} />
          <Field label="Character B" list="parent-options" value={b} readOnly={busy} autoComplete="off"
            onChange={(event) => { setB(event.target.value); onClearError('b'); }} error={error?.field === 'b' ? error.message : undefined} />
        </div>
        <button className="btn btn--secondary relate__compare" disabled={busy}>Compare</button>
      </form>
      {result && <Relationship result={result} />}
    </section>
  );
}
