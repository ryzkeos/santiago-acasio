import { Card, CardTitle, Pill } from './ui.jsx';
import { BikeIcon, BoltIcon, CarIcon, LayersIcon, BuildingIcon, RingIcon } from './icons.jsx';
import { SECTIONS, ordinal, slotCode } from '../format.js';

const TYPE_ICON = { MOTORCYCLE: BikeIcon, ELECTRIC: BoltIcon, CAR: CarIcon };

// Floor overview: floor tabs, one row per vehicle type, slot tiles, legend.
// Props: { map, floor, setFloor, justIssued, highlight, onPick, onSelect, readOnly = false, fill = true, className }
//   map        [{ floor, MOTORCYCLE: [...], ELECTRIC: [...], CAR: [...] }]; a slot is null or a vehicle record
//   justIssued ticket number of the last ticket this staff member issued (gets the accent ring)
//   highlight  { floor, type, slots: [2, 4, 6] } from Check Availability, or null
//   onPick     (type, floor, slot) called when a free tile is clicked
//   onSelect   (vehicle) called when an occupied tile is clicked (opens the slot dialog)
//   fill       true = the three rows stretch to fill the card (dashboard); false = rows keep their natural height (admin map)
export default function FloorMap({ map, floor, setFloor, justIssued, highlight, onPick, onSelect, readOnly = false, fill = true, className = '' }) {
  const floorData = map?.[floor - 1];

  let free = 0;
  let total = 0;
  if (floorData) {
    for (const s of SECTIONS) {
      total += (floorData[s.type] ?? []).length;
      free += (floorData[s.type] ?? []).filter((v) => v === null).length;
    }
  }

  return (
    <Card className={className}>
      <CardTitle title="Parking Floor Overview" subtitle="Availability by vehicle type." icon={<LayersIcon className="size-6" />}>
        {floorData && (
          <Pill>
            <span className="size-2.5 rounded-full bg-success-dot" />
            Available Slots <strong className="font-bold">{free} / {total}</strong>
          </Pill>
        )}
      </CardTitle>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-tint px-4 py-1.5 short:py-1">
        <div className="flex items-center gap-3 text-accent">
          <BuildingIcon className="size-6" />
          <span className="text-lg font-bold text-ink">{ordinal(floor)} Floor</span>
        </div>
        <div className="flex gap-1 rounded-lg bg-surface p-1">
          {[1, 2, 3].map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={f === floor}
              onClick={() => setFloor(f)}
              className={`h-8 rounded-md px-4 text-sm font-semibold ${f === floor ? 'bg-accent text-white' : 'text-ink-2 hover:bg-tint'}`}
            >
              {ordinal(f)}
            </button>
          ))}
        </div>
      </div>

      {floorData && (
        <div className={fill ? 'flex flex-1 flex-col' : 'flex flex-col'}>
          {SECTIONS.map((s) => {
            const slots = floorData[s.type] ?? [];
            const freeCount = slots.filter((v) => v === null).length;
            const TypeIcon = TYPE_ICON[s.type] ?? CarIcon;
            return (
              <div key={s.type} className={`grid grid-cols-1 items-center gap-3 border-t border-divider first:border-t-0 first:pt-1 md:grid-cols-[200px_1fr] md:gap-6 ${fill ? 'flex-1 py-2.5 short:py-1.5' : 'py-5 short:py-3'}`}>
                <div className="flex items-center gap-3.5">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-accent short:size-8">
                    <TypeIcon className="size-5" />
                  </div>
                  <div>
                    <p className="text-lg font-bold leading-tight">{s.label}</p>
                    <p className="text-sm text-ink-3">{freeCount} of {slots.length} free</p>
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-2">
                  {slots.map((vehicle, i) => {
                    const slot = i + 1;
                    const code = slotCode(s.type, slot);

                    if (vehicle) {
                      const isNew = !readOnly && vehicle.ticketNo === justIssued;
                      return (
                        <button
                          key={slot}
                          type="button"
                          title={`${vehicle.plateNo} (${vehicle.ticketNo})`}
                          aria-label={`${s.label} slot ${slot}, occupied by ${vehicle.plateNo}. View details`}
                          onClick={() => onSelect?.(vehicle)}
                          className={`flex h-[clamp(3.5rem,calc(16vh_-_4.5rem),6.5rem)] short:h-11 flex-col items-center justify-center gap-0.5 rounded-lg border border-line-strong bg-occupied px-1 hover:border-accent ${isNew ? 'ring-2 ring-inset ring-accent' : ''}`}
                        >
                          <span className="flex items-center gap-1.5 text-[15px] font-bold text-ink-2">
                            <TypeIcon className="size-4" />
                            {code}
                          </span>
                          <span className="max-w-full truncate text-xs text-ink-2">{vehicle.plateNo}</span>
                        </button>
                      );
                    }

                    const lit = highlight && highlight.floor === floor && highlight.type === s.type && highlight.slots.includes(slot);
                    const tileClass = `flex h-[clamp(3.5rem,calc(16vh_-_4.5rem),6.5rem)] short:h-11 flex-col items-center justify-center gap-0.5 rounded-lg border border-tint-line px-1 ${lit ? 'bg-tint ring-2 ring-inset ring-accent' : 'bg-surface'}`;
                    const inner = (
                      <>
                        <span className="flex items-center gap-1.5 text-[15px] font-bold text-accent">
                          <TypeIcon className="size-4" />
                          {code}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-ink-2">
                          <RingIcon className="size-3" />
                          Open
                        </span>
                      </>
                    );

                    return readOnly ? (
                      <div key={slot} className={tileClass}>{inner}</div>
                    ) : (
                      <button
                        key={slot}
                        type="button"
                        aria-label={`${s.label} slot ${slot}, free`}
                        className={`${tileClass} hover:bg-tint`}
                        onClick={() => onPick(s.type, floor, slot)}
                      >
                        {inner}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-5 text-xs text-ink-3 short:hidden">
        <span className="flex items-center gap-2">
          <span className="size-3 rounded border border-tint-line bg-surface" /> Open
        </span>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded border border-line-strong bg-occupied" /> Occupied
        </span>
        {!readOnly && (
          <span className="flex items-center gap-2">
            <span className="size-3 rounded bg-occupied ring-2 ring-inset ring-accent" /> Just Issued
          </span>
        )}
      </div>
    </Card>
  );
}
