import { Card, CardTitle, Pill } from './ui.jsx';
import { TicketIcon, CheckIcon } from './icons.jsx';
import { ordinal, typeLabel } from '../format.js';

const detailLabel = 'text-sm text-ink-3';

// "Latest Ticket" card. Props: { ticket, className }  (null → empty state)
export default function TicketCard({ ticket, className = '' }) {
  const title = <CardTitle title="Latest Ticket" subtitle="Most recent ticket in this session." icon={<TicketIcon className="size-6" />} />;

  if (!ticket) {
    return (
      <Card className={className}>
        {title}
        <p className="flex flex-1 items-center rounded-xl border border-line px-5 py-6 text-sm text-ink-3 short:py-3">No ticket issued yet. Issue one from Vehicle Entry.</p>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardTitle title="Latest Ticket" subtitle="Most recent ticket in this session." icon={<TicketIcon className="size-6" />}>
        <Pill className="text-accent">
          <CheckIcon className="size-4" />
          Issued {new Date(ticket.timeIn).toLocaleTimeString()}
        </Pill>
      </CardTitle>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-xl border border-line p-3.5 flex-1 short:p-2">
        <p className="rounded-lg bg-tint px-7 py-3 text-3xl short:py-1.5 short:text-2xl font-extrabold tracking-tight text-accent">{ticket.ticketNo}</p>
        <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          <div>
            <dt className={detailLabel}>Plate No.</dt>
            <dd className="font-bold">{ticket.plateNo}</dd>
          </div>
          <div>
            <dt className={detailLabel}>Model</dt>
            <dd className="font-bold">{ticket.model}</dd>
          </div>
          <div>
            <dt className={detailLabel}>Vehicle Type</dt>
            <dd className="font-bold">{typeLabel(ticket.type)}</dd>
          </div>
          <div>
            <dt className={detailLabel}>Location</dt>
            <dd className="font-bold">{ordinal(ticket.floor)} Floor</dd>
            <dd className="mt-1 inline-block rounded-md bg-tint px-2.5 py-0.5 text-sm font-semibold text-accent">Slot {ticket.slot}</dd>
          </div>
        </dl>
      </div>
    </Card>
  );
}
