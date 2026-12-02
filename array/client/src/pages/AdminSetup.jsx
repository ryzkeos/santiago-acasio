import { useCallback, useEffect, useState } from 'react';
import { api, getUser } from '../api.js';
import { SECTIONS, loadCategories, ordinal } from '../format.js';
import Header from '../components/Header.jsx';
import { Card, CardTitle, Field, Button, inputClass } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';
import { LayersIcon, TicketIcon, CarIcon, TrashIcon } from '../components/icons.jsx';

const EMPTY_CATEGORY = { label: '', first: '', next: '', slots: '' };
const field = `${inputClass} min-w-0`;

// Admin: prices per vehicle type, add or remove slots, add a vehicle category.
export default function AdminSetup() {
  const user = getUser();
  const [rates, setRates] = useState(null); // { CAR: { first: '40', next: '40' }, ... } as input text
  const [map, setMap] = useState(null);
  const [slots, setSlots] = useState({ floor: '1', type: '', count: '1' });
  const [category, setCategory] = useState(EMPTY_CATEGORY);
  const [toast, say] = useToast();

  const load = useCallback(async () => {
    try {
      const [r, m] = await Promise.all([api('/rates'), api('/parking/map'), loadCategories()]);
      setRates(Object.fromEntries(Object.entries(r).map(([t, v]) => [t, { first: String(v.first), next: String(v.next) }])));
      setMap(m);
    } catch (e) {
      say(e.message, 'error');
    }
  }, [say]);

  useEffect(() => {
    load();
  }, [load]);

  const setRate = (type, key) => (e) => setRates({ ...rates, [type]: { ...rates[type], [key]: e.target.value } });

  async function run(path, method, body, done, after) {
    try {
      const r = await api(path, { method, body });
      say(done(r));
      after?.();
      load();
    } catch (err) {
      say(err.message, 'error');
    }
  }

  const saveRates = (e) => {
    e.preventDefault();
    run('/admin/rates', 'PUT', { rates }, () => 'Prices saved.');
  };

  const changeSlots = (kind) => (e) => {
    e.preventDefault();
    const add = kind === 'add';
    run(add ? '/admin/slots' : '/admin/slots/remove', 'POST', { ...slots, type }, (r) => `${add ? 'Added' : 'Removed'}. ${ordinal(r.floor)} Floor ${r.type} now has ${r.total} slots.`);
  };

  const addCategory = (e) => {
    e.preventDefault();
    run('/admin/categories', 'POST', category, (r) => `${r.label} added.`, () => setCategory(EMPTY_CATEGORY));
  };

  const deleteCategory = (s) => {
    if (!window.confirm(`Delete ${s.label}? Its slots and price are removed.`)) return;
    run(`/admin/categories/${s.type}`, 'DELETE', undefined, (r) => `${r.label} deleted.`, () => setSlots((x) => ({ ...x, type: '' })));
  };

  // the chosen type, or the first category when none is chosen (or the chosen one was deleted)
  const type = SECTIONS.some((s) => s.type === slots.type) ? slots.type : SECTIONS[0]?.type ?? '';
  const current = map?.[Number(slots.floor) - 1]?.[type]?.length;
  const setCat = (key) => (e) => setCategory({ ...category, [key]: e.target.value });

  return (
    <div className="min-h-screen bg-bg font-sans text-ink">
      <Header user={user} tabs />
      {toast}
      <main className="grid grid-cols-12 content-start gap-6 px-6 py-6 short:gap-4 short:py-4">
        <Card className="col-span-12 lg:col-span-6">
          <CardTitle title="Pricing" subtitle="Pesos per vehicle type. Every started hour is billed." icon={<TicketIcon className="size-6" />} />
          {rates && (
            <form noValidate onSubmit={saveRates} className="flex flex-col gap-3">
              <div className="grid grid-cols-[1fr_1fr_1fr_2.5rem] gap-3 text-sm font-medium text-ink-3">
                <span>Vehicle Type</span>
                <span>First Hour</span>
                <span>Next Hours</span>
                <span />
              </div>
              {SECTIONS.filter((s) => rates[s.type]).map((s) => (
                <div key={s.type} className="grid grid-cols-[1fr_1fr_1fr_2.5rem] items-center gap-3">
                  <span className="truncate font-semibold">{s.label}</span>
                  <input className={field} type="number" min="0" step="0.01" aria-label={`${s.label} First Hour`} value={rates[s.type].first} onChange={setRate(s.type, 'first')} />
                  <input className={field} type="number" min="0" step="0.01" aria-label={`${s.label} Next Hours`} value={rates[s.type].next} onChange={setRate(s.type, 'next')} />
                  <button type="button" title={`Delete ${s.label}`} aria-label={`Delete ${s.label}`} onClick={() => deleteCategory(s)} className="flex size-10 items-center justify-center rounded-lg text-ink-3 hover:bg-tint hover:text-danger">
                    <TrashIcon className="size-5" />
                  </button>
                </div>
              ))}
              <Button type="submit" className="mt-1 w-full">Save Prices</Button>
            </form>
          )}
        </Card>

        <Card className="col-span-12 lg:col-span-6">
          <CardTitle title="Add or Remove Slots" subtitle="Change one section of a floor. Removed slots must be empty." icon={<LayersIcon className="size-6" />} />
          <form noValidate onSubmit={changeSlots('add')} className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Floor">
                <select className={field} value={slots.floor} onChange={(e) => setSlots({ ...slots, floor: e.target.value })}>
                  {[1, 2, 3].map((f) => <option key={f} value={f}>{ordinal(f)} Floor</option>)}
                </select>
              </Field>
              <Field label="Vehicle Type">
                <select className={field} value={type} onChange={(e) => setSlots({ ...slots, type: e.target.value })}>
                  {SECTIONS.map((s) => <option key={s.type} value={s.type}>{s.label}</option>)}
                </select>
              </Field>
              <Field label="Slots" hint={current !== undefined ? `Now ${current}` : ''}>
                <input className={field} type="number" min="1" step="1" value={slots.count} onChange={(e) => setSlots({ ...slots, count: e.target.value })} />
              </Field>
            </div>
            <div className="mt-1 grid grid-cols-2 gap-3">
              <Button type="submit">Add Slots</Button>
              <Button type="button" variant="secondary" onClick={changeSlots('remove')}>Remove Slots</Button>
            </div>
          </form>
        </Card>

        <Card className="col-span-12">
          <CardTitle title="Add Vehicle Category" subtitle="A new vehicle type with its own price and slots on every floor." icon={<CarIcon className="size-6" />} />
          <form noValidate onSubmit={addCategory} className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Field label="Category Name">
                <input className={field} autoComplete="off" placeholder="e.g., Truck" value={category.label} onChange={setCat('label')} />
              </Field>
              <Field label="First Hour">
                <input className={field} type="number" min="0" step="0.01" value={category.first} onChange={setCat('first')} />
              </Field>
              <Field label="Next Hours">
                <input className={field} type="number" min="0" step="0.01" value={category.next} onChange={setCat('next')} />
              </Field>
              <Field label="Slots Per Floor">
                <input className={field} type="number" min="1" step="1" value={category.slots} onChange={setCat('slots')} />
              </Field>
            </div>
            <Button type="submit" className="mt-1 w-full">Add Category</Button>
          </form>
        </Card>
      </main>
    </div>
  );
}
