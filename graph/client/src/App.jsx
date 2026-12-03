import { useEffect, useMemo, useState } from 'react';
import Header from './components/Header.jsx';
import BuyerPanel from './components/BuyerPanel.jsx';
import FilterPanel from './components/FilterPanel.jsx';
import SellerPanel from './components/SellerPanel.jsx';
import MapPanel from './components/MapPanel.jsx';
import StatusBar from './components/StatusBar.jsx';
import AuthPage from './components/AuthPage.jsx';
import * as api from './services/api.js';
import { buildCatalog, normalizeTitle } from './services/catalog.js';
import { alternatives, loadNet, routesFrom } from './services/roads.js';

const load = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
const store = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // storage unavailable
  }
};

function Dashboard({ user, onSignOut }) {
  const [net, setNet] = useState(null);
  const [extra, setExtra] = useState(() => load('shops_extra', []));
  const [saved, setSaved] = useState(() => load(`navs_${user.id}`, []));
  const [buyer, setBuyer] = useState(null);
  const [query, setQuery] = useState('');
  const [comic, setComic] = useState(null);
  const [stock, setStock] = useState(() => load('stock', {}));
  const [baseTitles, setBaseTitles] = useState([]);
  const [shopName, setShopName] = useState('');
  const [shopPin, setShopPin] = useState(null);
  const [shopStreet, setShopStreet] = useState('');
  const [editId, setEditId] = useState(null);
  const [over, setOver] = useState(() => load('shops_over', {}));
  const [gone, setGone] = useState(() => load('shops_del', []));
  const [mode, setMode] = useState('buyer');
  const [pinMode, setPinMode] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [maxKm, setMaxKm] = useState(null);
  const [routeIdx, setRouteIdx] = useState(0);
  const [status, setStatus] = useState({ tone: 'info', text: 'Ready.' });

  const say = (tone, text) => setStatus({ tone, text });
  const admin = user.role === 'admin';

  useEffect(() => {
    loadNet().then(setNet).catch(() => say('error', 'Could not load roads.'));
    api.getSellers().then((s) => setBaseTitles(buildCatalog(s).map((c) => c.title))).catch(() => {});
  }, []);

  const shops = useMemo(
    () => (net ? [...net.shops, ...extra].filter((s) => !gone.includes(s.id)).map((s) => ({ ...s, ...over[s.id] })) : []),
    [net, extra, over, gone],
  );
  const routed = useMemo(
    () => (buyer && net ? routesFrom(net, buyer, shops).sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity)) : shops),
    [net, shops, buyer],
  );
  const stockOf = (sh) => stock[sh.id] ?? sh.comics ?? [];
  const has = (id, key) => stockOf(shops.find((x) => x.id === id) ?? {}).some((t) => normalizeTitle(t) === key);
  const comics = useMemo(() => {
    const byKey = new Map();
    [...baseTitles, ...shops.flatMap(stockOf)].forEach((t) => byKey.has(normalizeTitle(t)) || byKey.set(normalizeTitle(t), t));
    return [...byKey]
      .map(([key, title]) => ({ key, title, count: shops.filter((s) => has(s.id, key)).length }))
      .sort((x, y) => x.title.localeCompare(y.title, undefined, { numeric: true, sensitivity: 'base' }));
  }, [baseTitles, stock, shops]);
  const rows = routed.filter((r) => (!comic || has(r.id, comic)) && (maxKm === null || r.km == null || r.km <= maxKm));
  const selected = rows.find((r) => r.id === selectedId) ?? (buyer ? rows.find((r) => r.line) ?? null : null);
  const routes = useMemo(() => (net && buyer && selected?.line ? alternatives(net, buyer, selected, 3) : []), [net, buyer, selected?.id]);
  const route = routes[routeIdx] ?? routes[0] ?? null;

  useEffect(() => setRouteIdx(0), [selected?.id, buyer]);

  function resetShopForm() {
    setEditId(null);
    setShopName('');
    setShopStreet('');
    setShopPin(null);
  }

  function changeMode(next) {
    setMode(next);
    setPinMode(null);
    resetShopForm();
  }

  function startEdit() {
    setEditId(selected.id);
    setShopName(selected.name);
    setShopStreet(selected.street ?? '');
    setShopPin(null);
    setPinMode(null);
    setMode('seller');
  }

  function deleteShop() {
    const id = selected.id;
    if (id.startsWith('X')) {
      const next = extra.filter((s) => s.id !== id);
      setExtra(next);
      store('shops_extra', next);
    } else {
      const next = [...gone, id];
      setGone(next);
      store('shops_del', next);
    }
    setSelectedId(null);
    say('success', 'Shop deleted.');
  }

  function startPin(who) {
    setPinMode(who);
    say('info', 'Click the map.');
  }

  function locate() {
    if (!navigator.geolocation) return say('error', 'Location is not available.');
    say('info', 'Locating…');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setBuyer({ lat: p.coords.latitude, lon: p.coords.longitude });
        setSelectedId(null);
        say('success', 'Location found.');
      },
      () => say('error', 'Location was denied.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function handlePin(lat, lon) {
    if (pinMode === 'buyer') {
      setBuyer({ lat, lon });
      setSelectedId(null);
    } else setShopPin({ lat, lon });
    setPinMode(null);
    say('success', 'Location set.');
  }

  function saveShop() {
    if (!admin) return;
    if (!shopName.trim() || (!shopPin && !editId)) return say('error', 'Enter a name and set a location.');
    const fields = { name: shopName.trim(), street: shopStreet.trim() || null, ...shopPin };
    if (!editId) {
      const next = [...extra, { id: `X${Date.now()}`, ...fields }];
      setExtra(next);
      store('shops_extra', next);
    } else if (editId.startsWith('X')) {
      const next = extra.map((s) => (s.id === editId ? { ...s, ...fields } : s));
      setExtra(next);
      store('shops_extra', next);
    } else {
      const next = { ...over, [editId]: { ...over[editId], ...fields } };
      setOver(next);
      store('shops_over', next);
    }
    say('success', 'Shop saved.');
    if (editId) setMode('buyer');
    resetShopForm();
  }

  function changeStock(id, fn) {
    const next = { ...stock, [id]: fn(stockOf(selected)) };
    setStock(next);
    store('stock', next);
  }

  const addStock = (title) => {
    const t = title.trim().replace(/\s+/g, ' ');
    changeStock(selected.id, (list) => (list.some((x) => normalizeTitle(x) === normalizeTitle(t)) ? list : [...list, t]));
  };
  const removeStock = (t) => changeStock(selected.id, (list) => list.filter((x) => x !== t));

  function saveNav() {
    if (!route) return say('error', 'Select a shop first.');
    const next = [{ id: selected.id, name: selected.name, km: route.km }, ...saved.filter((s) => s.id !== selected.id)];
    setSaved(next);
    store(`navs_${user.id}`, next);
    say('success', 'Navigation saved.');
  }

  return (
    <div className="app">
      <Header mode={mode} onModeChange={changeMode} user={user} onSignOut={onSignOut} />

      <div className="layout">
        <aside className="aside">
          <FilterPanel
            comics={comics} query={query} onQuery={setQuery} comic={comic} onComic={setComic} maxKm={maxKm} onMaxKm={setMaxKm}
            onReset={() => { setQuery(''); setComic(null); setMaxKm(null); }} located={!!buyer} rows={rows} total={routed.length} selectedId={selected?.id ?? null} onSelect={setSelectedId}
          />
        </aside>

        <main className="main-wrap">
          <section className="stage" aria-label="Map">
            <MapPanel
              shops={rows}
              buyer={buyer}
              shopPin={shopPin}
              line={route?.line ?? null}
              selectedId={selected?.id ?? null}
              pinMode={pinMode}
              onPin={handlePin}
              onSelect={setSelectedId}
            />

            <ul className="legend map-legend">
              <li><span className="legend-dot legend-dot--buyer" />You</li>
              <li><span className="legend-dot legend-dot--match" />Selected</li>
              <li><span className="legend-dot legend-dot--seller" />Shop</li>
              <li><span className="legend-line" />Route</li>
            </ul>

          </section>
        </main>

        <aside className="aside aside--right" aria-label="Details">
          {mode === 'seller' && admin ? (
            <SellerPanel editing={!!editId} name={shopName} onName={setShopName} street={shopStreet} onStreet={setShopStreet} onCancel={() => changeMode('buyer')} pin={shopPin} pinning={pinMode === 'shop'} onPin={() => startPin('shop')} onSave={saveShop} />
          ) : (
            <BuyerPanel
              located={!!buyer} pinning={pinMode === 'buyer'} onPin={() => startPin('buyer')} onLocate={locate}
              shop={selected} stock={selected ? stockOf(selected) : []} admin={admin}
              onAddStock={addStock} onRemoveStock={removeStock} onEdit={startEdit} onDelete={deleteShop}
              routes={routes} routeIndex={routeIdx} onRoute={setRouteIdx} onSave={saveNav} saved={saved} onPick={setSelectedId}
            />
          )}
          <datalist id="comic-options">{comics.map((c) => <option key={c.key} value={c.title} />)}</datalist>
        </aside>
      </div>

      <StatusBar status={status} graph={net && { vertices: net.n, edges: net.e }} />
    </div>
  );
}

const withRole = (u) => u && { ...u, role: load(`role_${u.id}`, 'user') };

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = checking, null = signed out

  useEffect(() => {
    api.setUnauthenticatedHandler(() => setUser(null));
    api.me().then((u) => setUser(withRole(u))).catch(() => setUser(null));
  }, []);

  async function signOut() {
    try {
      await api.logout();
    } catch {
      // Even if the request fails, return to the sign-in page.
    }
    setUser(null);
  }

  if (user === undefined) return <div className="auth" aria-busy="true" />;
  if (user === null) return <AuthPage onAuthed={(u) => setUser(withRole(u))} />;
  // Keyed by account so signing out or switching accounts starts from clean state.
  return <Dashboard key={user.id} user={user} onSignOut={signOut} />;
}
