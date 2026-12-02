import { useEffect, useState } from 'react';
import Modal, { Row } from './Modal.jsx';
import { Button } from './ui.jsx';
import { ExitIcon } from './icons.jsx';
import { computeFee, dateTime, duration, peso } from '../fee.js';
import { ordinal, slotCode, typeLabel } from '../format.js';

// Details of one parked vehicle, with the fee so far.
// Props: { vehicle, onClose, onRelease?(ticketNo) → Promise<boolean> }  (no onRelease = view only, for the admin)
export default function SlotDialog({ vehicle, onClose, onRelease }) {
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);

  // Keep the stay and the fee moving while the dialog is open.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  const fee = computeFee(vehicle.rate, vehicle.timeIn, now, vehicle.nextRate);

  async function release() {
    setBusy(true);
    const ok = await onRelease(vehicle.ticketNo);
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Modal title={`Slot ${slotCode(vehicle.type, vehicle.slot)}`} onClose={onClose}>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{ordinal(vehicle.floor)} Floor · Slot {slotCode(vehicle.type, vehicle.slot)}</h2>
          <p className="text-sm text-ink-3">Currently Parked</p>
        </div>
        <span className="rounded-lg bg-tint px-3 py-1.5 text-lg font-extrabold text-accent">{vehicle.ticketNo}</span>
      </div>

      <dl className="divide-y divide-divider border-y border-divider">
        <Row label="Plate No." value={vehicle.plateNo} />
        <Row label="Model" value={vehicle.model} />
        <Row label="Vehicle Type" value={typeLabel(vehicle.type)} />
        <Row label="Time In" value={dateTime(vehicle.timeIn)} />
        <Row label="Time Parked" value={duration(fee.minutes)} />
        <Row label="First Hour" value={peso(vehicle.rate)} />
        <Row label="Next Hours" value={`${peso(vehicle.nextRate)} / hour`} />
        <Row label={`Fee So Far (${fee.hours} hr)`} value={peso(fee.amount)} strong />
      </dl>

      <div className="mt-5 flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={onClose}>Close</Button>
        {onRelease && (
          <Button className="flex-1" onClick={release} disabled={busy}>
            <ExitIcon className="size-5" />Release &amp; Print Receipt
          </Button>
        )}
      </div>
    </Modal>
  );
}
