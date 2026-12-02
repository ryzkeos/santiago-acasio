import { Card, CardTitle, Field, Button, inputClass } from './ui.jsx';
import { CarIcon, TicketIcon, SearchIcon } from './icons.jsx';
import { SECTIONS, ordinal, slotCode } from '../format.js';

const MAX_SLOT = { MOTORCYCLE: 4, ELECTRIC: 4, CAR: 6 };

// "Vehicle Entry" card. The server checks every field, so the form is only a set of inputs.
// Props: { form, setForm, onAvailability, onIssue, className }
export default function InPanel({ form, setForm, onAvailability, onIssue, className = '' }) {
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <Card className={className}>
      <CardTitle title="Vehicle Entry" subtitle="Enter vehicle details and choose a slot." icon={<CarIcon className="size-6" />} />
      <form
        noValidate
        className="flex flex-1 flex-col justify-between gap-3 short:gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onIssue();
        }}
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Plate No.">
            <input className={inputClass} autoComplete="off" value={form.plateNo} onChange={set('plateNo')} />
          </Field>
          <Field label="Model">
            <input className={inputClass} autoComplete="off" value={form.model} onChange={set('model')} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Vehicle Type">
            <select className={inputClass} value={form.type} onChange={set('type')}>
              <option value="">Select</option>
              {SECTIONS.map((s) => (
                <option key={s.type} value={s.type}>{s.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Floor">
            <select className={inputClass} value={form.floor} onChange={set('floor')}>
              <option value="">Select</option>
              {[1, 2, 3].map((f) => (
                <option key={f} value={f}>{ordinal(f)} Floor</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Slot Number" hint={`1–${MAX_SLOT[form.type] ?? 6}${form.type && form.slot ? `  ·  ${slotCode(form.type, form.slot)}` : ''}`}>
          <input
            className={inputClass}
            type="number"
            min="1"
            max={MAX_SLOT[form.type] ?? 6}
            step="1"
            value={form.slot}
            onChange={set('slot')}
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-[5fr_6fr] sm:gap-4">
          <Button type="submit" className="px-2 text-sm xl:px-4 xl:text-[15px]"><TicketIcon className="size-5" />Issue Ticket</Button>
          <Button type="button" variant="secondary" className="px-2 text-sm xl:px-4 xl:text-[15px]" onClick={onAvailability}><SearchIcon className="hidden size-5 xl:block" /><span className="xl:hidden">Availability</span><span className="hidden xl:inline">Check Availability</span></Button>
        </div>
      </form>
    </Card>
  );
}
