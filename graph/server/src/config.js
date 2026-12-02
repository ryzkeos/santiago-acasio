// Shared constants.
// Pins can be anywhere on the map (map units, 100 = 1 km). Only absurd values are refused.
export const PIN_LIMIT = 10_000_000;
export const UNITS_PER_KM = 100;
export const K_NEAREST = 2;
export const MIN_EDGE_KM = 0.1;
export const MIN_PIN_GAP_UNITS = 30;
export const MAX_LISTINGS = 5;
export const MAX_TEXT = 80;
export const MAX_ROUTES = 50; // most alternative routes returned per seller
export const BUYER_VERTEX_ID = 'YOU';
export const CURRENCY = '₱';

export const PORT = Number(process.env.PORT) || 3000;
export const DB_PATH = process.env.DB_PATH || 'data/comics.db';
