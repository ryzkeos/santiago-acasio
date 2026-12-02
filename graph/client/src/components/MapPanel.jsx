import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export default function MapPanel({ shops, buyer, shopPin, line, selectedId, pinMode, onPin, onSelect }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const fitted = useRef(false);
  const cb = useRef({});
  cb.current = { pinMode, onPin, onSelect };

  useEffect(() => {
    const m = L.map(box.current, { zoomSnap: 0.25 }).setView([14.69, 120.98], 13);
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTR }).addTo(m);
    m.on('click', (e) => cb.current.pinMode && cb.current.onPin(e.latlng.lat, e.latlng.lng));
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      m.remove();
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    g.clearLayers();
    const dot = (p, cls, r) => L.circleMarker(p, { radius: r, className: `pt ${cls}`, bubblingMouseEvents: false }).addTo(g);
    if (line) L.polyline(line, { className: 'route-line', interactive: false }).addTo(g);
    shops.forEach((s) => {
      const label = s.km == null ? s.name : `${s.name} · ${s.km.toFixed(1)} km`;
      dot([s.lat, s.lon], s.id === selectedId ? 'pt--selected' : 'pt--shop', s.id === selectedId ? 11 : 9)
        .bindTooltip(label)
        .on('click', () => !cb.current.pinMode && cb.current.onSelect(s.id));
    });
    if (buyer) dot([buyer.lat, buyer.lon], 'pt--buyer', 10).bindTooltip('You');
    if (shopPin) dot([shopPin.lat, shopPin.lon], 'pt--new', 10).bindTooltip('New shop');
    const room = box.current.clientWidth > 900 ? 400 : 40;
    const opts = { paddingTopLeft: [40, 40], paddingBottomRight: [room, 40] };
    if (line) m.fitBounds(L.polyline(line).getBounds(), opts);
    else if (!fitted.current && shops.length) {
      fitted.current = true;
      m.fitBounds(L.latLngBounds(shops.map((s) => [s.lat, s.lon])), opts);
    }
  }, [shops, buyer, shopPin, line, selectedId]);

  return (
    <div className={`map-box${pinMode ? ' map-box--pinning' : ''}`}>
      <div ref={box} className="map-live" />
    </div>
  );
}
