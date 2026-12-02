import Modal, { Row } from './Modal.jsx';
import { Button } from './ui.jsx';
import { dateTime, duration, peso } from '../fee.js';
import { spaceLabel, typeLabel } from '../format.js';

// Receipt shown after a vehicle leaves. Props: { receipt, onClose }
// `receipt` is the object returned by POST /api/parking/release.
export default function Receipt({ receipt: r, onClose }) {
  return (
    <Modal title="Parking Receipt" onClose={onClose}>
      <div className="mb-4 text-center">
        <h2 className="text-xl font-extrabold tracking-tight">Robinsons Parking</h2>
        <p className="text-sm text-ink-3">Official Receipt</p>
      </div>

      <dl className="divide-y divide-divider border-y border-dashed border-line-strong">
        <Row label="Ticket No." value={r.ticketNo} />
        <Row label="Plate No." value={r.plateNo} />
        <Row label="Vehicle" value={`${r.model} (${typeLabel(r.type)})`} />
        <Row label="Slot" value={spaceLabel(r)} />
        <Row label="Time In" value={dateTime(r.timeIn)} />
        <Row label="Time Out" value={dateTime(r.timeOut)} />
        <Row label="Time Parked" value={duration(r.minutes)} />
        <Row label="First Hour" value={peso(r.rate)} />
        <Row label="Next Hours" value={`${peso(r.nextRate)} / hour`} />
        <Row label="Billed Hours" value={`${r.hours} hr`} />
        <Row label="Total" value={peso(r.amount)} strong />
        {r.releasedBy && <Row label="Released By" value={r.releasedBy} />}
      </dl>

      <p className="mt-3 text-center text-xs text-ink-3">Every started hour is billed as a full hour. Thank you!</p>

      <div className="no-print mt-5 flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={onClose}>Done</Button>
        <Button className="flex-1" onClick={() => window.print()}>Print</Button>
      </div>
    </Modal>
  );
}
