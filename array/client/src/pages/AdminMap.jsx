import { useCallback, useEffect, useState } from 'react';
import { api, getUser } from '../api.js';
import { loadCategories } from '../format.js';
import Header from '../components/Header.jsx';
import FloorMap from '../components/FloorMap.jsx';
import FloorSummary from '../components/FloorSummary.jsx';
import SlotDialog from '../components/SlotDialog.jsx';

// Read-only floor map for the admin. Spec: specs/M7-admin-pages.md
export default function AdminMap() {
  const user = getUser();
  const [map, setMap] = useState(null);
  const [floor, setFloor] = useState(1);
  const [selected, setSelected] = useState(null); // vehicle shown in the dialog

  const refresh = useCallback(async () => {
    try {
      const [m] = await Promise.all([api('/parking/map'), loadCategories()]);
      setMap(m);
    } catch {
      /* keep the last map */
    }
  }, []);

  // Live map: load now, then every 5 s; the interval is cleared on unmount.
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5000);
    return () => clearInterval(id);
  }, [refresh]);

  return (
    <div className="min-h-screen bg-bg font-sans text-ink">
      <Header user={user} tabs />
      {/* Content-height page: the map sets the row height and the summary card stretches to match it. */}
      <main className="grid grid-cols-12 content-start gap-6 px-6 py-6 short:gap-4 short:py-4">
        <div className="col-span-12 flex flex-col gap-6 lg:col-span-9">
          <FloorMap className="flex-1" readOnly fill={false} map={map} floor={floor} setFloor={setFloor} onSelect={setSelected} />
        </div>
        <div className="col-span-12 flex flex-col gap-6 lg:col-span-3">
          <FloorSummary className="flex-1" map={map} floor={floor} />
        </div>
      </main>
      {selected && <SlotDialog vehicle={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
