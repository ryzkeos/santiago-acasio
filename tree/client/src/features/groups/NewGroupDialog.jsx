import { useEffect, useId, useRef, useState } from 'react';
import Dialog from '../../components/Dialog.jsx';
import Field from '../../components/Field.jsx';
import { cleanName } from '../../services/api.js';

const MIN_CHARACTERS = 6;
const MAX_CHARACTERS = 20;
const emptyRow = () => ({ name: '', parentName: '' });

export default function NewGroupDialog({ draft, error, busy, onClearError, onClose, onCreate, trigger }) {
  const [name, setName] = useState(draft?.name ?? '');
  const [rows, setRows] = useState(() => draft?.characters ?? Array.from({ length: MIN_CHARACTERS }, emptyRow));
  const formId = useId();
  const errorInput = useRef(null);
  const complete = rows.filter((row) => row.name.trim() && row.parentName.trim()).length;
  const canCreate = name.trim() && complete >= MIN_CHARACTERS;

  useEffect(() => { if (error) errorInput.current?.focus(); }, [error]);

  function changeGroupName(value) {
    onClearError();
    setName(value);
    if (cleanName(value) === cleanName(name)) return;
    setRows((current) => current.map((row) => row.parentName === cleanName(name) ? { ...row, parentName: '' } : row));
  }

  function changeRow(index, field, value) {
    onClearError();
    setRows((current) => {
      const oldName = cleanName(current[index].name);
      const renamed = field === 'name' && oldName && cleanName(value) !== oldName;
      return current.map((row, rowIndex) => {
        if (rowIndex === index) return { ...row, [field]: value };
        if (renamed && rowIndex > index && row.parentName === oldName) return { ...row, parentName: '' };
        return row;
      });
    });
  }

  return (
    <Dialog title="New Group" onClose={onClose} busy={busy} trigger={trigger} actions={(
      <>
        <span className="starter__count" aria-live="polite">{complete >= MIN_CHARACTERS
          ? <>{complete + 1} nodes ✓</>
          : <><strong>{complete + 1} of 7</strong> nodes filled</>}</span>
        <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn--primary" form={formId} disabled={busy || !canCreate}>Create Group</button>
      </>
    )}>
      <form id={formId} className="form-stack starter" onSubmit={(event) => {
        event.preventDefault();
        if (canCreate && !busy) onCreate({ name, characters: rows });
      }}>
        <p>A group needs at least 7 nodes: the group itself plus 6 characters. Add more anytime after creating it.</p>
        <Field label="Group Name" value={name} onChange={(event) => changeGroupName(event.target.value)} readOnly={busy}
          aria-required="true" data-initial-focus error={error && !error.row ? error.message : undefined}
          ref={error && !error.row ? errorInput : undefined} />
        <table className="starter__table" aria-label="Starter characters">
          <thead><tr><th scope="col">#</th><th scope="col">Character</th><th scope="col">Parent</th></tr></thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <th scope="row">{index + 1}</th>
                <td><Field label={`Character ${index + 1}`} labelHidden value={row.name} readOnly={busy}
                  onChange={(event) => changeRow(index, 'name', event.target.value)}
                  error={error?.row === index + 1 ? error.message : undefined}
                  ref={error?.row === index + 1 ? errorInput : undefined} /></td>
                <td>
                  <select aria-label={`Parent of character ${index + 1}`} className="field__control" value={row.parentName} disabled={busy}
                    onChange={(event) => changeRow(index, 'parentName', event.target.value)}>
                    <option value="">Choose A Parent</option>
                    {name.trim() && <option value={cleanName(name)}>{cleanName(name)} (group)</option>}
                    {rows.slice(0, index).map((earlier, i) => earlier.name.trim()
                      ? <option key={i} value={cleanName(earlier.name)}>{cleanName(earlier.name)}</option> : null)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="starter__more">
          <p className="muted">Parents can be the group or any character listed above it.</p>
          <button type="button" className="btn btn--secondary" disabled={busy || rows.length >= MAX_CHARACTERS}
            onClick={() => setRows((current) => [...current, emptyRow()])}>+ Add Row</button>
        </div>
      </form>
    </Dialog>
  );
}
