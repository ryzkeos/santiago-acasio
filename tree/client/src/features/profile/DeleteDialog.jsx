import Dialog from '../../components/Dialog.jsx';

export default function DeleteDialog({ name, groupName, totalNodes, busy, onClose, onConfirm, trigger }) {
  return (
    <Dialog title={`Delete ${name}?`} onClose={onClose} busy={busy} trigger={trigger} actions={(
      <>
        <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy} data-initial-focus>Cancel</button>
        <button type="button" className="btn btn--danger-solid" onClick={onConfirm} disabled={busy}>Delete</button>
      </>
    )}>
      <p className="dialog__body">{name} will be removed from <strong>{groupName}</strong>. The group will then have {totalNodes - 1} characters. This can't be undone.</p>
    </Dialog>
  );
}
