import { useState } from 'react';
import Modal, { Row } from './Modal.jsx';
import { Button, Field, inputClass } from './ui.jsx';
import { TicketIcon } from './icons.jsx';
import { ordinal, slotCode, typeLabel } from '../format.js';

// Entry dialog for one free slot: plate and model, then issue the ticket.
// Props: { slot: { type, floor, slot }, onClose, onIssue(body) → Promise<boolean> }
export default function EntryDialog({ slot, onClose, onIssue }) {
  const [plateNo, setPlateNo] = useState('');
  const [model, setModel] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const ok = await onIssue({ plateNo, model, type: slot.type, floor: slot.floor, slot: slot.slot });
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Modal title="Vehicle Entry" onClose={onClose}>
      <form noValidate onSubmit={submit}>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">{ordinal(slot.floor)} Floor · Slot {slotCode(slot.type, slot.slot)}</h2>
            <p className="text-sm text-ink-3">Vehicle Entry</p>
          </div>
          <span className="rounded-lg bg-tint px-3 py-1.5 text-lg font-extrabold text-accent">Open</span>
        </div>
        <dl className="mb-4 divide-y divide-divider border-y border-divider">
          <Row label="Vehicle Type" value={typeLabel(slot.type)} />
        </dl>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Plate No.">
            <input className={inputClass} autoFocus autoComplete="off" value={plateNo} onChange={(e) => setPlateNo(e.target.value)} />
          </Field>
          <Field label="Model">
            <input className={inputClass} autoComplete="off" value={model} onChange={(e) => setModel(e.target.value)} />
          </Field>
        </div>
        <div className="mt-5 flex gap-3">
          <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button type="submit" className="flex-1" disabled={busy}><TicketIcon className="size-5" />Issue Ticket</Button>
        </div>
      </form>
    </Modal>
  );
}
