// Maps the app's 1000 x 600 map units (100 units = 1 km) to real coordinates on the OpenStreetMap area
// the demo data was drawn for (about 10 km x 6 km around Cubao, Quezon City). The old static map.png
// was exported from exactly this box, so the seeded shops still sit on their streets.
// Web Mercator spaces latitude non-linearly, so y is interpolated in Mercator space, not in degrees.

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 600;
export const BOUNDS = { west: 121.006, east: 121.098, south: 14.593, north: 14.647 };

const RAD = Math.PI / 180;
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));
const latFromMercY = (y) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RAD;

const yNorth = mercY(BOUNDS.north);
const ySouth = mercY(BOUNDS.south);

/** @returns {[number, number]} [lat, lng] for a point in map units. */
export function unitsToLatLng(x, y) {
  const lng = BOUNDS.west + (x / MAP_WIDTH) * (BOUNDS.east - BOUNDS.west);
  const lat = latFromMercY(yNorth + (y / MAP_HEIGHT) * (ySouth - yNorth));
  return [lat, lng];
}

/** @returns {{x: number, y: number}} Map units (unrounded) for a lat/lng. */
export function latLngToUnits(lat, lng) {
  return {
    x: ((lng - BOUNDS.west) / (BOUNDS.east - BOUNDS.west)) * MAP_WIDTH,
    y: ((mercY(lat) - yNorth) / (ySouth - yNorth)) * MAP_HEIGHT,
  };
}
