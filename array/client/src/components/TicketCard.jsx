import { Card, CardTitle, Pill } from './ui.jsx';
import { TicketIcon, CheckIcon } from './icons.jsx';
import { ordinal, slotCode, typeLabel } from '../format.js';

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
      <div className="flex-1 overflow-x-auto rounded-xl border border-line">
        <table className="h-full w-full min-w-[34rem] table-fixed whitespace-nowrap text-left">
          <thead>
            <tr className="bg-tint text-sm text-ink-3">
              {['Ticket No.', 'Plate No.', 'Model', 'Vehicle Type', 'Location', 'Time In'].map((h) => (
                <th key={h} className="truncate px-4 py-2 font-medium short:py-1">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="font-bold">
              <td className="truncate px-4 py-3 text-lg font-extrabold text-accent short:py-1.5">{ticket.ticketNo}</td>
              <td className="truncate px-4 py-3 short:py-1.5">{ticket.plateNo}</td>
              <td className="truncate px-4 py-3 short:py-1.5">{ticket.model}</td>
              <td className="truncate px-4 py-3 short:py-1.5">{typeLabel(ticket.type)}</td>
              <td className="truncate px-4 py-3 short:py-1.5">{ordinal(ticket.floor)} Floor · {slotCode(ticket.type, ticket.slot)}</td>
              <td className="truncate px-4 py-3 short:py-1.5">{new Date(ticket.timeIn).toLocaleTimeString('en-PH', { timeStyle: 'short' })}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Card>
  );
}
