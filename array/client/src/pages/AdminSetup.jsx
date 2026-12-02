import { useCallback, useEffect, useState } from 'react';
import { api, getUser } from '../api.js';
import { ordinal } from '../format.js';
import { SECTIONS } from '../format.js';
import Header from '../components/Header.jsx';
import { Card, CardTitle, Field, Button, StatusPill, inputClass } from '../components/ui.jsx';
import { LayersIcon, TicketIcon } from '../components/icons.jsx';

// Admin: prices per vehicle type (first hour, next hours) and adding slots to a floor section.
export default function AdminSetup() {
  const user = getUser();
  const [rates, setRates] = useState(null); // { CAR: { first: '40', next: '40' }, ... } as input text
  const [map, setMap] = useState(null);
  const [slots, setSlots] = useState({ floor: '1', type: 'CAR', count: '1' });
  const [status, setStatus] = useState({ message: '', kind: 'success' });
  const say = (message, kind = 'success') => setStatus({ message, kind });

  const load = useCallback(async () => {
    try {
      const [r, m] = await Promise.all([api('/rates'), api('/parking/map')]);
      setRates(Object.fromEntries(Object.entries(r).map(([t, v]) => [t, { first: String(v.first), next: String(v.next) }])));
      setMap(m);
    } catch (e) {
      say(e.message, 'error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setRate = (type, key) => (e) => setRates({ ...rates, [type]: { ...rates[type], [key]: e.target.value } });

  async function saveRates(e) {
    e.preventDefault();
    try {
      await api('/admin/rates', { method: 'PUT', body: { rates } });
      say('Prices saved.');
      load();
    } catch (err) {
      say(err.message, 'error');
    }
  }

  async function addSlots(e) {
    e.preventDefault();
    try {
      const r = await api('/admin/slots', { method: 'POST', body: slots });
      say(`Added. ${ordinal(r.floor)} Floor ${r.type} now has ${r.total} slots.`);
      load();
    } catch (err) {
      say(err.message, 'error');
    }
  }

  const current = map?.[Number(slots.floor) - 1]?.[slots.type]?.length;

  return (
    <div className="min-h-screen bg-bg font-sans text-ink">
      <Header user={user} tabs>
        <StatusPill message={status.message} kind={status.kind} />
      </Header>
      <main className="grid grid-cols-12 content-start gap-6 px-6 py-6 short:gap-4 short:py-4">
        <Card className="col-span-12 lg:col-span-6">
          <CardTitle title="Pricing" subtitle="Pesos per vehicle type. Every started hour is billed." icon={<TicketIcon className="size-6" />} />
          {rates && (
            <form noValidate onSubmit={saveRates} className="flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-3 text-sm font-medium text-ink-3">
                <span>Vehicle Type</span>
                <span>First Hour</span>
                <span>Next Hours</span>
              </div>
              {SECTIONS.map((s) => (
                <div key={s.type} className="grid grid-cols-3 items-center gap-3">
                  <span className="truncate font-semibold">{s.label}</span>
                  <input className={`${inputClass} min-w-0`} type="number" min="0" step="0.01" aria-label={`${s.label} First Hour`} value={rates[s.type].first} onChange={setRate(s.type, 'first')} />
                  <input className={`${inputClass} min-w-0`} type="number" min="0" step="0.01" aria-label={`${s.label} Next Hours`} value={rates[s.type].next} onChange={setRate(s.type, 'next')} />
                </div>
              ))}
              <Button type="submit" className="mt-1 w-full">Save Prices</Button>
            </form>
          )}
        </Card>

        <Card className="col-span-12 lg:col-span-6">
          <CardTitle title="Add Slots" subtitle="Grow one section of a floor." icon={<LayersIcon className="size-6" />} />
          <form noValidate onSubmit={addSlots} className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Floor">
                <select className={`${inputClass} min-w-0`} value={slots.floor} onChange={(e) => setSlots({ ...slots, floor: e.target.value })}>
                  {[1, 2, 3].map((f) => <option key={f} value={f}>{ordinal(f)} Floor</option>)}
                </select>
              </Field>
              <Field label="Vehicle Type">
                <select className={`${inputClass} min-w-0`} value={slots.type} onChange={(e) => setSlots({ ...slots, type: e.target.value })}>
                  {SECTIONS.map((s) => <option key={s.type} value={s.type}>{s.label}</option>)}
                </select>
              </Field>
              <Field label="Slots To Add" hint={current !== undefined ? `Now ${current}` : ''}>
                <input className={`${inputClass} min-w-0`} type="number" min="1" step="1" value={slots.count} onChange={(e) => setSlots({ ...slots, count: e.target.value })} />
              </Field>
            </div>
            <Button type="submit" className="mt-1 w-full">Add Slots</Button>
          </form>
        </Card>
      </main>
    </div>
  );
}
