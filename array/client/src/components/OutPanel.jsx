import { useState } from 'react';
import { Card, CardTitle, Field, Button, inputClass } from './ui.jsx';
import { ExitIcon } from './icons.jsx';

// "Vehicle Exit" card (flex-1 via className so the left column ends on the shared bottom line).
// Props: { onRelease(ticketNo) → Promise<boolean>, className }
export default function OutPanel({ onRelease, className = '' }) {
  const [ticketNo, setTicketNo] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (await onRelease(ticketNo)) setTicketNo(''); // clear the field only after a successful release
  }

  return (
    <Card className={className}>
      <CardTitle title="Vehicle Exit" subtitle="Release a parking slot by ticket number." icon={<ExitIcon className="size-6" />} />
      <form noValidate className="flex flex-1 flex-col justify-center gap-2" onSubmit={submit}>
        <Field label="Ticket No.">
          <div className="flex gap-3">
            <input
              className={`${inputClass} min-w-0`}
              autoComplete="off"
              placeholder="e.g., T-0012"
              value={ticketNo}
              onChange={(e) => setTicketNo(e.target.value)}
            />
            <Button type="submit" variant="secondary" className="shrink-0"><ExitIcon className="size-5" />Release Slot</Button>
          </div>
        </Field>
      </form>
    </Card>
  );
}
