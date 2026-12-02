import { useState } from 'react';
import ShopCard from './ShopCard.jsx';

const WIDTH = 1000;
const HEIGHT = 600;
// Static OpenStreetMap export of a 10 km x 6 km area (client/public/map.png), so 100 units = 1 km.
const MAP_IMAGE = '/map.png';
const vertexName = (id) => (id === 'YOU' ? 'You' : id);
const edgeKey = (a, b) => [a, b].sort().join('|');

// Renders server data only: vertices, edges and the nearest path all come from the API.
export default function MapPanel({ graph, search, buyerPin, sellerPin, pinMode, onPin, sellers = [], shopId = null, onShop = () => {} }) {
  const [hasImage, setHasImage] = useState(false);
  const vertices = graph?.vertices ?? [];
  const edges = graph?.edges ?? [];
  const at = new Map(vertices.map((v) => [v.id, v]));
  const sellerById = new Map(sellers.map((s) => [s.id, s]));
  const openShop = shopId === null ? null : sellerById.get(shopId) ?? null;

  // Plain-text hover tooltip: shop name plus its comics.
  const shopTitle = (v) => {
    const s = sellerById.get(v.sellerId);
    const comics = s ? s.listings.map((l) => `${l.title} · ₱${l.price}`) : [];
    return [`${v.id} · ${v.businessName}`, ...comics].join('\n');
  };
  const toggleShop = (v) => onShop(v.sellerId === shopId ? null : v.sellerId);

  const path = search?.nearest?.path ?? [];
  const shortest = new Set(path.slice(1).map((id, i) => edgeKey(path[i], id)));
  const isShortest = (e) => shortest.has(edgeKey(e.a, e.b));

  const rows = new Map([...(search?.results ?? []), ...(search?.unreachable ?? [])].map((r) => [`S${r.sellerId}`, r]));
  const unreachable = new Set((search?.unreachable ?? []).map((r) => `S${r.sellerId}`));
  const nearestId = search?.nearest ? `S${search.nearest.sellerId}` : null;

  function handleClick(e) {
    if (!pinMode) {
      onShop(null);
      return;
    }
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    const x = Math.min(WIDTH, Math.max(0, Math.round(p.x)));
    const y = Math.min(HEIGHT, Math.max(0, Math.round(p.y)));
    onPin(x, y);
  }

  function edgeLabel(e) {
    const a = at.get(e.a);
    const b = at.get(e.b);
    if (!a || !b) return null;
    // Label placement only: unit normal of the edge direction, pointing up.
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const flip = Math.cos(angle) < 0 ? -1 : 1;
    const nx = Math.sin(angle) * flip;
    const ny = -Math.cos(angle) * flip;
    return (
      <text
        key={`l-${e.a}-${e.b}`}
        className={`map-edge-label${isShortest(e) ? ' map-edge-label--shortest' : ''}`}
        x={(a.x + b.x) / 2 + nx * 13}
        y={(a.y + b.y) / 2 + ny * 13}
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

  return (
    <div className={`map-box${pinMode ? ' map-box--pinning' : ''}`}>
      <svg
        className={`map-svg${pinMode ? ' map-svg--pinning' : ''}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Simulated map of seller locations and routes"
        onClick={handleClick}
      >
        <defs>
          <pattern id="map-grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path className="map-grid-line" d="M50 0 H0 V50" fill="none" />
          </pattern>
        </defs>
        <rect className="map-bg" width={WIDTH} height={HEIGHT} />
        <rect width={WIDTH} height={HEIGHT} fill="url(#map-grid)" />
        <image
          href={MAP_IMAGE}
          x="0" y="0" width={WIDTH} height={HEIGHT}
          preserveAspectRatio="none"
          onLoad={() => setHasImage(true)}
          onError={() => setHasImage(false)}
        />
        {hasImage
          ? <rect className="map-wash" width={WIDTH} height={HEIGHT} />
          : <path className="map-water" d="M740 0 C790 120 880 170 1000 190" />}
        {/* Annotates the background image: Camp Aguinaldo is a gated military camp with no public road. */}
        <text className="map-note" x="640" y="243" textAnchor="middle">Gated camp · no public road</text>
        <line className="map-scale" x1="30" y1="572" x2="130" y2="572" />
        <text className="map-note" x="80" y="560" textAnchor="middle">1 km</text>
        {hasImage ? (
          // The OSM export prints its own "© OpenStreetMap contributors" credit bottom-right.
          <text className="map-note" x="150" y="576">Distances are graph weights, not real road distances.</text>
        ) : (
          <text className="map-note" x="990" y="584" textAnchor="end">Simulated map, prototype only. Not real road distances.</text>
        )}

        {edges.filter((e) => !isShortest(e)).map((e) => line(e, 'base'))}
        {edges.filter(isShortest).map((e) => line(e, 'red'))}
        {edges.map(edgeLabel)}

        {vertices.map((v) => {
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
              {...(buyer ? {} : {
                tabIndex: 0,
                role: 'button',
                'aria-label': `${v.id} ${v.businessName}. Show comics for sale.`,
                onClick: (e) => { if (!pinMode) { e.stopPropagation(); toggleShop(v); } },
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
                <text
                  className={`vertex-note${v.id === nearestId ? ' vertex-note--nearest' : ''}`}
                  x={v.x}
                  y={v.y + r + 16}
                >
                  {row.reachable ? `${row.distanceKm.toFixed(1)} km` : 'unreachable'}
                </text>
              )}
            </g>
          );
        })}

        {!search && buyerPin && (
          <g>
            <title>Your pinned location</title>
            <circle className="pin pin--buyer" cx={buyerPin.x} cy={buyerPin.y} r="22" />
            <text className="pin-label pin-label--buyer" x={buyerPin.x} y={buyerPin.y}>You</text>
          </g>
        )}
        {sellerPin && (
          <g>
            <title>New seller location</title>
            <circle className="pin pin--seller" cx={sellerPin.x} cy={sellerPin.y} r="17" />
            <text className="pin-label pin-label--seller" x={sellerPin.x} y={sellerPin.y}>New</text>
          </g>
        )}
      </svg>
      {openShop && <ShopCard seller={openShop} onClose={() => onShop(null)} />}
    </div>
  );
}
