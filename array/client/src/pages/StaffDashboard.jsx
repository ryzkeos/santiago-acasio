import { useCallback, useEffect, useState } from 'react';
import { api, getUser } from '../api.js';
import { ordinal, spaceLabel } from '../format.js';
import Header from '../components/Header.jsx';
import InPanel from '../components/InPanel.jsx';
import OutPanel from '../components/OutPanel.jsx';
import FloorMap from '../components/FloorMap.jsx';
import TicketCard from '../components/TicketCard.jsx';
import SlotDialog from '../components/SlotDialog.jsx';
import EntryDialog from '../components/EntryDialog.jsx';
import Receipt from '../components/Receipt.jsx';
import { StatusPill } from '../components/ui.jsx';

const EMPTY_FORM = { plateNo: '', model: '', type: '', floor: '', slot: '' };

// Spec: specs/M6-staff-dashboard.md
export default function StaffDashboard() {
  const user = getUser();
  const [map, setMap] = useState(null); // from GET /api/parking/map
  const [floor, setFloor] = useState(1); // floor tab
  const [form, setForm] = useState(EMPTY_FORM);
  const [ticket, setTicket] = useState(null); // last ticket issued
  const [justIssued, setJustIssued] = useState(null); // its ticket number, for the accent ring
  const [highlight, setHighlight] = useState(null); // free slots found by View Availability
  const [selected, setSelected] = useState(null); // occupied slot shown in the exit dialog
  const [entry, setEntry] = useState(null); // free slot { type, floor, slot } shown in the entry dialog
  const [receipt, setReceipt] = useState(null); // shown after a release
  const [status, setStatus] = useState({ message: '', kind: 'success' });

  const say = (message, kind = 'success') => setStatus({ message, kind });

  // A failed background refresh is ignored; the next one tries again.
  const refresh = useCallback(async () => {
    try {
      setMap(await api('/parking/map'));
    } catch {
      /* keep the last map */
    }
  }, []);

  // Load now, then every 5 s; the interval is cleared on unmount.
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5000);
    return () => clearInterval(id);
  }, [refresh]);

  // Clicking a free tile opens the entry dialog for that slot.
  const pick = (type, tileFloor, slot) => setEntry({ type, floor: tileFloor, slot });

  async function checkAvailability() {
    setHighlight(null);
    try {
      const { free } = await api(`/parking/availability?floor=${encodeURIComponent(form.floor)}&type=${encodeURIComponent(form.type)}`);
      const where = `${form.type} on ${ordinal(Number(form.floor))} Floor`;
      if (free.length === 0) {
        say(`No free ${form.type} slot on ${ordinal(Number(form.floor))} Floor.`);
      } else {
        say(`${where}: slots ${free.join(', ')} free`);
        setFloor(Number(form.floor)); // show the floor that was checked
        setHighlight({ floor: Number(form.floor), type: form.type, slots: free });
      }
    } catch (e) {
      say(e.message, 'error');
    }
  }

  // Returns true on success so the entry dialog knows to close.
  async function issue(body) {
    setHighlight(null);
    try {
      const record = await api('/parking/issue', { method: 'POST', body });
      setTicket(record);
      setJustIssued(record.ticketNo);
      setFloor(record.floor);
      setForm((f) => ({ ...f, plateNo: '', model: '', slot: '' }));
      say(`Ticket ${record.ticketNo} issued: ${spaceLabel(record)}.`);
      refresh();
      return true;
    } catch (e) {
      say(e.message, 'error');
      return false;
    }
  }

  // Returns true on success so OutPanel can clear its field.
  async function release(ticketNo) {
    setHighlight(null);
    try {
      const record = await api('/parking/release', { method: 'POST', body: { ticketNo } });
      setJustIssued(null);
      setReceipt(record);
      say(`Slot released: ${spaceLabel(record)} is now available.`);
      refresh();
      return true;
    } catch (e) {
      say(e.message, 'error');
      return false;
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg lg:h-screen font-sans text-ink">
      <Header user={user} tabs={user.role === 'ADMIN'}>
        <StatusPill message={status.message} kind={status.kind} />
      </Header>
      <main className="grid min-h-0 flex-1 grid-cols-12 gap-4 lg:overflow-y-auto px-6 py-4 short:gap-2.5 short:px-4 short:py-2.5 lg:grid-rows-[1fr_auto]">
        <InPanel className="col-span-12 lg:col-span-4" form={form} setForm={setForm} max={map?.[Number(form.floor) - 1]?.[form.type]?.length} onAvailability={checkAvailability} onIssue={() => issue(form)} />
        <FloorMap
          className="col-span-12 lg:col-span-8"
          map={map}
          floor={floor}
          setFloor={setFloor}
          justIssued={justIssued}
          highlight={highlight}
          onPick={pick}
          onSelect={setSelected}
        />
        <OutPanel className="col-span-12 lg:col-span-4" onRelease={release} />
        <TicketCard className="col-span-12 lg:col-span-8" ticket={ticket} />
      </main>
      {entry && <EntryDialog slot={entry} onClose={() => setEntry(null)} onIssue={issue} />}
      {selected && <SlotDialog vehicle={selected} onClose={() => setSelected(null)} onRelease={release} />}
      {receipt && <Receipt receipt={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}
