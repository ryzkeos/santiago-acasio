import { useEffect, useMemo, useState } from 'react';
import Header from './components/Header.jsx';
import BuyerPanel from './components/BuyerPanel.jsx';
import SellerPanel from './components/SellerPanel.jsx';
import ResultsTable from './components/ResultsTable.jsx';
import RoutesPanel from './components/RoutesPanel.jsx';
import MapPanel from './components/MapPanel.jsx';
import StatusBar from './components/StatusBar.jsx';
import AuthPage from './components/AuthPage.jsx';
import * as api from './services/api.js';
import { buildCatalog } from './services/catalog.js';

const EMPTY_BUYER = { lookingFor1: '', lookingFor2: '' };
const EMPTY_SELLER = { address: '', businessName: '', listings: [{ title: '', price: '' }] };
const MAX_LISTINGS = 5;
const MIN_PIN_GAP_UNITS = 30;

const MSG = {
  required: 'Please fill in all required fields.',
  title: 'Please enter a comic title.',
  pin: 'Please pin your location first.',
  price: 'Please enter a valid price.',
  duplicateTitle: 'Each comic can only be listed once.',
  selectSeller: 'Please select a seller first.',
  overlap: 'Location overlaps an existing location.',
};

const normalize = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase();

// Name and contact come from the account. Order as the server: Looking For 1 -> pin.
function validateBuyerForm(buyer, pin) {
  if (!buyer.lookingFor1.trim()) return MSG.title;
  if (!pin) return MSG.pin;
  return null;
}

// The business name is only asked for when the account has none.
function validateSellerForm(seller, pin, user) {
  const { address, businessName, listings } = seller;
  if (!address.trim() || (!user.businessName && !businessName.trim())) return MSG.required;
  if (listings.some((l) => !l.title.trim())) return MSG.required;
  for (const l of listings) {
    const price = l.price.trim() === '' ? NaN : Number(l.price);
    if (!Number.isFinite(price) || price <= 0 || price > 100000) return MSG.price;
  }
  if (new Set(listings.map((l) => normalize(l.title))).size !== listings.length) return MSG.duplicateTitle;
  if (!pin) return MSG.pin;
  return null;
}

function Dashboard({ user, onUserChange, onSignOut }) {
  const [graph, setGraph] = useState(null);
  const [sellers, setSellers] = useState([]);
  const [shopId, setShopId] = useState(null);
  const [buyer, setBuyer] = useState(EMPTY_BUYER);
  const [buyerPin, setBuyerPin] = useState(null);
  const [buyerId, setBuyerId] = useState(null);
  const [seller, setSeller] = useState(EMPTY_SELLER);
  const [sellerPin, setSellerPin] = useState(null);
  const [mode, setMode] = useState('buyer');
  const [pinMode, setPinMode] = useState(null);
  const [search, setSearch] = useState(null);
  const [selectedSellerId, setSelectedSellerId] = useState(null);
  const [routeIndex, setRouteIndex] = useState(0);
  const [panelsOpen, setPanelsOpen] = useState(true);
  const [status, setStatus] = useState({ tone: 'info', text: 'Ready.' });
  const [busy, setBusy] = useState(false);

  const say = (tone, text) => setStatus({ tone, text });

  useEffect(() => {
    api.getGraph().then(setGraph).catch((err) => say('error', err.message));
    // The comic list is only a convenience (suggestions, shop details), so a failure here stays quiet.
    api.getSellers().then(setSellers).catch(() => {});
  }, []);

  const catalog = useMemo(() => buildCatalog(sellers), [sellers]);

  // After a search the nearest row is selected automatically.
  useEffect(() => {
    setSelectedSellerId(search?.nearest?.sellerId ?? null);
  }, [search]);

  // Picking another seller (or searching again) goes back to its recommended route.
  useEffect(() => {
    setRouteIndex(0);
  }, [selectedSellerId, search]);

  const selectedRow = search?.results.find((r) => r.sellerId === selectedSellerId) ?? null;
  const routes = selectedRow?.routes ?? [];
  const activeRoute = routes[routeIndex] ?? routes[0] ?? null;

  const displayedGraph = search?.graph ?? graph;
  const nextLabel = `S${Math.max(0, ...(graph?.vertices ?? []).map((v) => v.sellerId ?? 0)) + 1}`;

  function buyerChanged() {
    setBuyerId(null);
    setSearch(null);
  }

  function updateBuyer(field, value) {
    setBuyer((b) => ({ ...b, [field]: value }));
    buyerChanged();
  }

  function updateSeller(field, value) {
    setSeller((s) => ({ ...s, [field]: value }));
  }

  function updateListing(i, field, value) {
    setSeller((s) => ({ ...s, listings: s.listings.map((l, idx) => (idx === i ? { ...l, [field]: value } : l)) }));
  }

  function addListing() {
    setSeller((s) => (s.listings.length < MAX_LISTINGS ? { ...s, listings: [...s.listings, { title: '', price: '' }] } : s));
  }

  function removeListing(i) {
    setSeller((s) => ({ ...s, listings: s.listings.filter((_, idx) => idx !== i) }));
  }

  // Switching forms cancels an active pin so a map click can't pin for the hidden form.
  function changeMode(next) {
    setMode(next);
    setPinMode(null);
  }

  function startPinning(who) {
    setPinMode(who);
    say('info', 'Click the map to pin your location.');
  }

  async function saveBuyer() {
    const msg = validateBuyerForm(buyer, buyerPin);
    if (msg) return say('error', msg);
    setBusy(true);
    try {
      const res = await api.createBuyer({ ...buyer, ...buyerPin });
      setBuyerId(res.buyer.id);
      say('success', 'Buyer details saved.');
    } catch (err) {
      say('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveSeller() {
    const msg = validateSellerForm(seller, sellerPin, user);
    if (msg) return say('error', msg);
    setBusy(true);
    try {
      await api.createSeller({
        ...seller,
        ...sellerPin,
        listings: seller.listings.map((l) => ({ title: l.title, price: Number(l.price) })),
      });
      setSeller(EMPTY_SELLER);
      setSellerPin(null);
      setPinMode(null);
      setSearch(null);
      say('success', 'Seller details saved.');
      setGraph(await api.getGraph());
      setSellers(await api.getSellers());
      onUserChange(await api.me());
    } catch (err) {
      say('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  function handlePin(x, y) {
    const sellers = (displayedGraph?.vertices ?? []).filter((v) => v.kind === 'seller');
    if (sellers.some((v) => Math.hypot(v.x - x, v.y - y) < MIN_PIN_GAP_UNITS)) {
      return say('error', MSG.overlap);
    }
    if (pinMode === 'buyer') {
      setBuyerPin({ x, y });
      buyerChanged();
    } else if (pinMode === 'seller') {
      setSellerPin({ x, y });
    }
    setPinMode(null);
    say('success', 'Location pinned.');
  }

  async function findSellers() {
    const msg = validateBuyerForm(buyer, buyerPin);
    if (msg) return say('error', msg);
    setBusy(true);
    try {
      const res = await api.search({ ...buyer, ...buyerPin });
      setSearch(res);
      say(res.status === 'OK' ? 'success' : 'error', res.message);
    } catch (err) {
      say('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveResult() {
    if (selectedSellerId === null || !search?.results.some((r) => r.sellerId === selectedSellerId)) {
      return say('error', MSG.selectSeller);
    }
    setBusy(true);
    try {
      let id = buyerId;
      if (id === null) {
        id = (await api.createBuyer({ ...buyer, ...buyerPin })).buyer.id;
        setBuyerId(id);
      }
      await api.saveResult({ buyerId: id, sellerId: selectedSellerId, path: activeRoute?.path });
      say('success', 'Result saved.');
    } catch (err) {
      say('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app">
      <Header mode={mode} onModeChange={changeMode} user={user} onSignOut={onSignOut} />

      <div className="layout">
        <aside className="aside">
          {mode === 'buyer' ? (
          <BuyerPanel
            buyer={buyer}
            onChange={updateBuyer}
            buyerPin={buyerPin}
            pinMode={pinMode}
            onPin={startPinning}
            buyerId={buyerId}
            onSave={saveBuyer}
            onFind={findSellers}
            busy={busy}
            catalog={catalog}
          />
          ) : (
          <SellerPanel
            user={user}
            seller={seller}
            onChange={updateSeller}
            onListingChange={updateListing}
            onAddListing={addListing}
            onRemoveListing={removeListing}
            sellerPin={sellerPin}
            pinMode={pinMode}
            onPin={startPinning}
            nextLabel={nextLabel}
            onSave={saveSeller}
            busy={busy}
          />
          )}
        </aside>

        <main className="main-wrap">
          {/* The map fills the whole stage; the legend, Results and Available Routes float on top of it. */}
          <section className="stage" aria-label="Map">
            <MapPanel
              graph={displayedGraph}
              search={search}
              activePath={activeRoute?.path ?? null}
              buyerPin={buyerPin}
              sellerPin={sellerPin}
              pinMode={pinMode}
              onPin={handlePin}
              sellers={sellers}
              shopId={shopId}
              onShop={setShopId}
            />

            <ul className="legend map-legend">
              <li><span className="legend-dot legend-dot--buyer" />You</li>
              <li><span className="legend-dot legend-dot--match" />Has Your Comic</li>
              <li><span className="legend-dot legend-dot--seller" />Other Shop</li>
              <li className="legend-optional"><span className="legend-line legend-line--route" />Route (km)</li>
              <li><span className="legend-line" />Selected Route</li>
            </ul>

            <div className="floating">
              <button type="button" className="btn btn--secondary btn--inline floating-toggle" aria-expanded={panelsOpen} onClick={() => setPanelsOpen((o) => !o)}>
                {panelsOpen ? 'Hide Panels' : 'Show Panels'}
              </button>
              {panelsOpen && (
                <>
                  <div className="results">
                    <ResultsTable
                      search={search}
                      selectedSellerId={selectedSellerId}
                      onSelect={setSelectedSellerId}
                      onSave={saveResult}
                      busy={busy}
                    />
                  </div>
                  <div className="routes">
                    <RoutesPanel seller={selectedRow} routes={routes} selectedIndex={routeIndex} onSelect={setRouteIndex} />
                  </div>
                </>
              )}
            </div>
          </section>
        </main>
      </div>

      <StatusBar status={status} graph={displayedGraph} />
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
  if (user === null) return <AuthPage onAuthed={setUser} />;
  // Keyed by account so signing out or switching accounts starts from clean state.
  return <Dashboard key={user.id} user={user} onUserChange={setUser} onSignOut={signOut} />;
}
