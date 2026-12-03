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

function Dashboard({ user, onSignOut }) {
  const [net, setNet] = useState(null);
  const [shops, setShops] = useState([]);
  const [saved, setSaved] = useState([]);
  const [buyer, setBuyer] = useState(null);
  const [query, setQuery] = useState('');
  const [comic, setComic] = useState(null);
  const [baseTitles, setBaseTitles] = useState([]);
  const [shopName, setShopName] = useState('');
  const [shopPin, setShopPin] = useState(null);
  const [shopStreet, setShopStreet] = useState('');
  const [editId, setEditId] = useState(null);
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
    api.getShops().then(setShops).catch((e) => say('error', e.message));
    api.getNavs().then(setSaved).catch(() => {});
    api.getSellers().then((s) => setBaseTitles(buildCatalog(s).map((c) => c.title))).catch(() => {});
  }, []);

  const routed = useMemo(
    () => (buyer && net ? routesFrom(net, buyer, shops).sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity)) : shops),
    [net, shops, buyer],
  );
  const stockOf = (sh) => sh.comics ?? [];
  const has = (id, key) => stockOf(shops.find((x) => x.id === id) ?? {}).some((t) => normalizeTitle(t) === key);
  const comics = useMemo(() => {
    const byKey = new Map();
    [...baseTitles, ...shops.flatMap(stockOf)].forEach((t) => byKey.has(normalizeTitle(t)) || byKey.set(normalizeTitle(t), t));
    return [...byKey]
      .map(([key, title]) => ({ key, title, count: shops.filter((s) => has(s.id, key)).length }))
      .sort((x, y) => x.title.localeCompare(y.title, undefined, { numeric: true, sensitivity: 'base' }));
  }, [baseTitles, shops]);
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

  const apply = (shop) => setShops((list) => list.map((x) => (x.id === shop.id ? shop : x)));

  async function deleteShop() {
    try {
      await api.deleteShop(selected.id);
      setShops((list) => list.filter((x) => x.id !== selected.id));
      setSelectedId(null);
      say('success', 'Shop deleted.');
    } catch (e) {
      say('error', e.message);
    }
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

  async function saveShop() {
    if (!admin) return;
    if (!shopName.trim() || (!shopPin && !editId)) return say('error', 'Enter a name and set a location.');
    const fields = { name: shopName.trim(), street: shopStreet.trim(), ...shopPin };
    try {
      if (editId) apply(await api.updateShop(editId, fields));
      if (!editId) {
        const created = await api.createShop(fields);
        setShops((list) => [...list, created]);
      }
      say('success', 'Shop saved.');
      if (editId) setMode('buyer');
      resetShopForm();
    } catch (e) {
      say('error', e.message);
    }
  }

  async function saveComics(list) {
    try {
      apply(await api.setComics(selected.id, list));
    } catch (e) {
      say('error', e.message);
    }
  }

  const addStock = (title) => {
    const t = title.trim().replace(/\s+/g, ' ');
    const list = stockOf(selected);
    if (!list.some((x) => normalizeTitle(x) === normalizeTitle(t))) saveComics([...list, t]);
  };
  const removeStock = (t) => saveComics(stockOf(selected).filter((x) => x !== t));

  async function saveNav() {
    if (!route) return say('error', 'Select a shop first.');
    try {
      await api.saveNav({ shopId: selected.id, km: route.km });
      setSaved(await api.getNavs());
      say('success', 'Navigation saved.');
    } catch (e) {
      say('error', e.message);
    }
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

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = checking, null = signed out

  useEffect(() => {
    api.setUnauthenticatedHandler(() => setUser(null));
    api.me().then(setUser).catch(() => setUser(null));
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
  if (user === null) return <AuthPage onAuthed={(u) => setUser(u)} />;
  // Keyed by account so signing out or switching accounts starts from clean state.
  return <Dashboard key={user.id} user={user} onSignOut={signOut} />;
}
