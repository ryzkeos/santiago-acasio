import { useEffect, useReducer, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import ShopCard from './ShopCard.jsx';
import { BOUNDS, unitsToLatLng, latLngToUnits } from '../services/geo.js';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
// The old static export of the same area. It sits under the live tiles, so the map is still usable offline.
const FALLBACK_IMAGE = '/map.png';
const vertexName = (id) => (id === 'YOU' ? 'You' : id);
const edgeKey = (a, b) => [a, b].sort().join('|');

// Live OpenStreetMap (Leaflet) with the graph drawn on top. Vertices, edges and the selected route all come
// from the API in map units; geo.js turns them into positions on the real map, and the SVG is redrawn
// whenever the map moves or zooms, so shapes keep their pixel size.
export default function MapPanel({ graph, search, activePath = null, buyerPin, sellerPin, pinMode, onPin, sellers = [], shopId = null, onShop = () => {} }) {
  const boxRef = useRef(null);
  const svgRef = useRef(null);
  const [map, setMap] = useState(null);
  const [, redraw] = useReducer((n) => n + 1, 0);

  const vertices = graph?.vertices ?? [];
  const edges = graph?.edges ?? [];
  const sellerById = new Map(sellers.map((s) => [s.id, s]));
  const openShop = shopId === null ? null : sellerById.get(shopId) ?? null;

  // Map clicks pin a location, or close an open shop card. Kept in a ref so the Leaflet handler is bound once.
  const onMapClick = useRef(null);
  onMapClick.current = (latlng) => {
    if (!pinMode) {
      onShop(null);
      return;
    }
    const p = latLngToUnits(latlng.lat, latlng.lng);
    onPin(Math.round(p.x), Math.round(p.y)); // anywhere on the map, no clamping
  };

  useEffect(() => {
    const bounds = L.latLngBounds([BOUNDS.south, BOUNDS.west], [BOUNDS.north, BOUNDS.east]);
    const m = L.map(boxRef.current, {
      minZoom: 3,
      maxZoom: 19,
      zoomSnap: 0.25,
      worldCopyJump: true,
    });
    // Leave room on the right for the floating panels, so the graph starts out unobstructed.
    const room = boxRef.current.clientWidth > 900 ? 400 : 0;
    m.fitBounds(bounds, { animate: false, paddingBottomRight: [room, 0] });
    m.createPane('fallback').style.zIndex = '150'; // below the tile pane (200)
    L.imageOverlay(FALLBACK_IMAGE, bounds, { pane: 'fallback' }).addTo(m);
    L.tileLayer(TILES, { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(m);
    L.control.scale({ imperial: false }).addTo(m);
    m.attributionControl.setPrefix('Distances are graph weights, not real road distances');
    // Redraw in the same frame as the map itself: a normal state update can be painted one frame late.
    const sync = () => flushSync(redraw);
    m.on('move zoom resize', sync);

    // Leaflet animates a zoom by CSS-scaling its tiles, and only fires `zoom` once the animation ends. Without
    // this the graph would sit still and then jump. Give the graph the same transform, with the same duration
    // and easing, so it scales together with the tiles; at the end the real positions are redrawn.
    m.on('zoomanim', (e) => {
      const svg = svgRef.current;
      if (!svg) return;
      const size = m.getSize();
      const s = m.getZoomScale(e.zoom);
      const from = m.project(m.getCenter(), e.zoom);
      const to = m.project(e.center, e.zoom);
      const x = size.x / 2 + (from.x - to.x) - (s * size.x) / 2;
      const y = size.y / 2 + (from.y - to.y) - (s * size.y) / 2;
      svg.style.transformOrigin = '0 0';
      svg.style.transition = 'transform 0.25s cubic-bezier(0, 0, 0.25, 1)';
      svg.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    });
    m.on('zoomend', () => {
      const svg = svgRef.current;
      if (!svg) return;
      sync(); // new positions first, then drop the animation transform, so no frame shows the old ones
      svg.style.transition = 'none';
      svg.style.transform = '';
    });
    m.on('click', (e) => onMapClick.current(e.latlng));

    const watcher = new ResizeObserver(() => m.invalidateSize());
    watcher.observe(boxRef.current);
    setMap(m);
    return () => {
      watcher.disconnect();
      m.remove();
    };
  }, []);

  const pt = (x, y) => {
    const p = map.latLngToContainerPoint(unitsToLatLng(x, y));
    return { x: p.x, y: p.y };
  };

  // Plain-text hover tooltip: shop name plus its comics.
  const shopTitle = (v) => {
    const s = sellerById.get(v.sellerId);
    const comics = s ? s.listings.map((l) => `${l.title} · ₱${l.price}`) : [];
    return [`${v.id} · ${v.businessName}`, ...comics].join('\n');
  };
  const toggleShop = (v) => onShop(v.sellerId === shopId ? null : v.sellerId);

  // The route the buyer picked (the recommended one by default); falls back to the nearest seller's route.
  const path = activePath ?? search?.nearest?.path ?? [];
  const shortest = new Set(path.slice(1).map((id, i) => edgeKey(path[i], id)));
  const isShortest = (e) => shortest.has(edgeKey(e.a, e.b));

  const rows = new Map([...(search?.results ?? []), ...(search?.unreachable ?? [])].map((r) => [`S${r.sellerId}`, r]));
  const unreachable = new Set((search?.unreachable ?? []).map((r) => `S${r.sellerId}`));
  const nearestId = search?.nearest ? `S${search.nearest.sellerId}` : null;

  function render() {
    const at = new Map(vertices.map((v) => [v.id, { ...v, ...pt(v.x, v.y) }]));

    function edgeLabel(e) {
      const a = at.get(e.a);
      const b = at.get(e.b);
      if (!a || !b) return null;
      // Label placement only: unit normal of the edge direction, pointing up.
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const flip = Math.cos(angle) < 0 ? -1 : 1;
      return (
        <text
          key={`l-${e.a}-${e.b}`}
          className={`map-edge-label${isShortest(e) ? ' map-edge-label--shortest' : ''}`}
          x={(a.x + b.x) / 2 + Math.sin(angle) * flip * 13}
          y={(a.y + b.y) / 2 - Math.cos(angle) * flip * 13}
        >
          {e.km.toFixed(1)}
        </text>
      );
    }

    const line = (e, extra) => {
      const a = at.get(e.a);
      const b = at.get(e.b);
      if (!a || !b) return null;
      return (
        <line
          key={`${extra}-${e.a}-${e.b}`}
          className={`map-edge${e.temporary ? ' map-edge--temp' : ''}${extra === 'red' ? ' map-edge--shortest' : ''}`}
          x1={a.x} y1={a.y} x2={b.x} y2={b.y}
        />
      );
    };

    const camp = pt(640, 243);
    const size = map.getSize();
    const buyerAt = buyerPin && pt(buyerPin.x, buyerPin.y);
    const sellerAt = sellerPin && pt(sellerPin.x, sellerPin.y);

    return (
      <svg ref={svgRef} className="map-svg" width={size.x} height={size.y} role="img" aria-label="Map of seller locations and routes">
        {/* Annotates the map: Camp Aguinaldo is a gated military camp with no public road. */}
        <text className="map-note" x={camp.x} y={camp.y} textAnchor="middle">Gated camp · no public road</text>

        {edges.filter((e) => !isShortest(e)).map((e) => line(e, 'base'))}
        {edges.filter(isShortest).map((e) => line(e, 'red'))}
        {edges.map(edgeLabel)}

        {[...at.values()].map((v) => {
          const buyer = v.kind === 'buyer';
          const row = rows.get(v.id);
          const r = buyer ? 22 : v.matching ? 17 : 15;
          const cls = buyer
            ? 'vertex--buyer'
            : v.matching
              ? `vertex--match${unreachable.has(v.id) ? ' vertex--unreachable' : ''}`
              : 'vertex--seller';
          return (
            <g
              key={v.id}
              className={buyer ? undefined : 'shop'}
              // While pinning, shops let the click through to the map so the overlap check still applies.
              style={pinMode ? { pointerEvents: 'none' } : undefined}
              {...(buyer ? {} : {
                tabIndex: 0,
                role: 'button',
                'aria-label': `${v.id} ${v.businessName}. Show comics for sale.`,
                onClick: () => { if (!pinMode) toggleShop(v); },
                onKeyDown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && !pinMode) { e.preventDefault(); toggleShop(v); } },
              })}
            >
              <title>{buyer ? 'You' : shopTitle(v)}</title>
              {!buyer && v.sellerId === shopId && <circle className="vertex-open" cx={v.x} cy={v.y} r={r + 4} />}
              {v.id === nearestId && <circle className="vertex-ring" cx={v.x} cy={v.y} r={r + 7} />}
              <circle className={cls} cx={v.x} cy={v.y} r={r} />
              <text className={`vertex-label${cls === 'vertex--seller' ? ' vertex-label--seller' : ''}`} x={v.x} y={v.y}>
                {vertexName(v.id)}
              </text>
              {v.matching && row && (
                <text className={`vertex-note${v.id === nearestId ? ' vertex-note--nearest' : ''}`} x={v.x} y={v.y + r + 16}>
                  {row.reachable ? `${row.distanceKm.toFixed(1)} km` : 'unreachable'}
                </text>
              )}
            </g>
          );
        })}

        {!search && buyerAt && (
          <g>
            <title>Your pinned location</title>
            <circle className="pin pin--buyer" cx={buyerAt.x} cy={buyerAt.y} r="22" />
            <text className="pin-label pin-label--buyer" x={buyerAt.x} y={buyerAt.y}>You</text>
          </g>
        )}
        {sellerAt && (
          <g>
            <title>New seller location</title>
            <circle className="pin pin--seller" cx={sellerAt.x} cy={sellerAt.y} r="17" />
            <text className="pin-label pin-label--seller" x={sellerAt.x} y={sellerAt.y}>New</text>
          </g>
        )}
      </svg>
    );
  }

  return (
    <div className={`map-box${pinMode ? ' map-box--pinning' : ''}`}>
      <div ref={boxRef} className="map-live" />
      {map && render()}
      {openShop && <ShopCard seller={openShop} onClose={() => onShop(null)} />}
    </div>
  );
}
