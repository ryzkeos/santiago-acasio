import { useId, useState } from 'react';
import Dialog from '../../components/Dialog.jsx';
import Field from '../../components/Field.jsx';

export default function EditDialog({ selection, draft, onClose, onSave, error, busy, trigger }) {
  const formId = useId();
  const { node, profile, path, isRoot } = selection;
  const parent = path.at(-2);
  const initial = {
    name: node.name,
    relationship: profile?.relationship ?? '',
    firstAppearance: profile?.firstAppearance ?? '',
    bio: profile?.bio ?? '',
  };
  const [fields, setFields] = useState(() => ({ ...initial, ...draft }));
  const change = (key) => (event) => setFields({ ...fields, [key]: event.target.value });
  const changed = Object.entries(fields).filter(([key, value]) => value.trim() !== initial[key]);

  function submit(event) {
    event.preventDefault();
    onSave(Object.fromEntries(changed));
  }

  return (
    <Dialog title={isRoot ? 'Edit group' : `Edit ${node.name}`} onClose={onClose} busy={busy} trigger={trigger} actions={(
      <>
        <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn--primary" form={formId} disabled={busy || !changed.length}>Save changes</button>
      </>
    )}>
      <form id={formId} className="form-stack" onSubmit={submit} noValidate>
        <Field label={isRoot ? 'Group name' : 'Name'} value={fields.name} onChange={change('name')} aria-required="true" readOnly={busy} data-initial-focus />
        {!isRoot && <Field label={`Relationship to ${parent.name}`} value={fields.relationship} onChange={change('relationship')} maxLength={60} readOnly={busy} />}
        <Field label="First appearance" value={fields.firstAppearance} onChange={change('firstAppearance')} maxLength={60} readOnly={busy} />
        <Field label="Short bio" multiline rows={4} value={fields.bio} onChange={change('bio')} maxLength={280} count={fields.bio.length} readOnly={busy} />
        {!isRoot && <p className="reason-box">Parent can't be changed: characters stay where they were added.</p>}
        {error && <p className="field__error" role="alert">{error}</p>}
      </form>
    </Dialog>
  );
}
