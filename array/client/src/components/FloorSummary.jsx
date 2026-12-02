import { Card, CardTitle } from './ui.jsx';
import { BikeIcon, BoltIcon, CarIcon, BuildingIcon } from './icons.jsx';
import { SECTIONS, ordinal } from '../format.js';

const TYPE_ICON = { MOTORCYCLE: BikeIcon, ELECTRIC: BoltIcon, CAR: CarIcon };
const pct = (free, total) => (total ? `${(free / total) * 100}%` : '0%');

// Free-slot count for one floor: a floor total, then one bar row per section. Props: { map, floor, className }
export default function FloorSummary({ map, floor, className = '' }) {
  const floorData = map?.[floor - 1];

  const rows = SECTIONS.map((s) => {
    const slots = floorData?.[s.type] ?? [];
    const total = slots.length;
    const free = slots.filter((v) => v === null).length;
    return { ...s, total, free };
  });
  const free = rows.reduce((n, r) => n + r.free, 0);
  const total = rows.reduce((n, r) => n + r.total, 0);

  return (
    <Card className={className}>
      <CardTitle title={`${ordinal(floor)} Floor`} subtitle="Free slots right now." icon={<BuildingIcon className="size-6" />} />

      <div className="flex flex-col gap-3 rounded-xl border border-tint-line bg-tint p-4">
        <span className="text-sm font-medium text-ink-2">Available on This Floor</span>
        <p className="flex items-baseline gap-2">
          <span className="text-4xl font-extrabold tracking-tight text-accent short:text-3xl">{free}</span>
          <span className="text-sm text-ink-3">of {total} slots</span>
        </p>
        <div className="h-2 overflow-hidden rounded-full bg-surface">
          <div className="h-full bg-accent" style={{ width: pct(free, total) }} />
        </div>
      </div>

      <div className="flex flex-col">
        {rows.map((r) => {
          const TypeIcon = TYPE_ICON[r.type] ?? CarIcon;
          return (
            <div key={r.type} className="flex items-center gap-3 border-t border-divider py-3.5 first:border-t-0 short:py-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-tint text-accent">
                <TypeIcon className="size-4" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{r.label}</span>
                  <span className="text-ink-3">
                    <strong className="font-semibold text-ink">{r.free}</strong> / {r.total} free
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-divider">
                  <div className="h-full bg-accent" style={{ width: pct(r.free, r.total) }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-auto flex items-center gap-2 text-xs text-ink-3 short:hidden">
        <span className="size-2 rounded-full bg-success-dot" /> Live · refreshes every 5 seconds
      </p>
    </Card>
  );
}
