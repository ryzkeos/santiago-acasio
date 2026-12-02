import Field from '../../components/Field.jsx';

function namesInTree(tree) {
  return tree ? [tree.name, ...tree.children.flatMap(namesInTree)] : [];
}

export default function AddForm({ tree, values, onChange, onSubmit, moreOpen, onToggleMore, fieldErrors, signedIn, busy }) {
  const change = (key) => (event) => onChange(key, event.target.value);
  return (
    <section className="card add-card" aria-labelledby="add-heading">
      <h2 id="add-heading">Add a character</h2>
      <form className="form-stack" onSubmit={onSubmit} noValidate>
        <Field label="New character" name="name" placeholder="e.g. Rachel Summers" value={values.name}
          onChange={change('name')} error={fieldErrors.name} aria-required="true" autoComplete="off" readOnly={busy} />
        <Field label="Parent character" name="parentName" list="parent-options" value={values.parentName}
          onChange={change('parentName')} error={fieldErrors.parentName} aria-required="true" autoComplete="off" readOnly={busy}
          hint="Filled in from your selection. Suggestions as you type." />
        <datalist id="parent-options">
          {namesInTree(tree).map((name) => <option key={name} value={name} />)}
        </datalist>
        <Field label="Relationship to parent (optional)" name="relationship" value={values.relationship}
          onChange={change('relationship')} maxLength={60} error={fieldErrors.relationship} readOnly={busy} />
        <button type="button" className="disclosure" aria-expanded={moreOpen} aria-controls="add-more" onClick={onToggleMore} disabled={busy}>
          {moreOpen ? '−' : '+'} First appearance and bio (optional)
        </button>
        <div id="add-more" className="form-stack" hidden={!moreOpen}>
          <Field label="First appearance" name="firstAppearance" value={values.firstAppearance} onChange={change('firstAppearance')}
            maxLength={60} error={fieldErrors.firstAppearance} readOnly={busy} />
          <Field label="Short bio" name="bio" multiline rows={3} value={values.bio} onChange={change('bio')}
            maxLength={280} count={values.bio.length} error={fieldErrors.bio} readOnly={busy} />
        </div>
        <button className="btn btn--primary btn--wide" disabled={busy || !tree}>Add Node</button>
        {!signedIn && <p className="add-card__hint muted">Log in to add, edit or delete characters.</p>}
      </form>
    </section>
  );
}
