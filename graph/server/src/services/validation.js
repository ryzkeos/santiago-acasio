import { MAP_WIDTH, MAP_HEIGHT, MAX_LISTINGS, MAX_TEXT } from '../config.js';
import { normalizeTitle } from './titles.js';

const MSG = {
  required: 'Please fill in all required fields.',
  contact: 'Please enter a valid contact number.',
  title: 'Please enter a comic title.',
  pin: 'Please pin your location first.',
  price: 'Please enter a valid price.',
  duplicateTitle: 'Each comic can only be listed once.',
};

const fail = (message) => ({ ok: false, message });
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const tooLong = (s) => s.length > MAX_TEXT;

function validContact(contact) {
  if (!/^[+\d][\d\s-]*$/.test(contact) || contact.length > 20) return false;
  const digits = contact.replace(/\D/g, '').length;
  return digits >= 7 && digits <= 15;
}

function readPin(body) {
  const { x, y } = body ?? {};
  const inBounds = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  return inBounds(x, MAP_WIDTH) && inBounds(y, MAP_HEIGHT) ? { x, y } : null;
}

/**
 * Validates a buyer payload. Order: required -> contact -> Looking For 1 -> pin.
 * @param {object} body
 * @returns {{ok:true,value:object}|{ok:false,message:string}}
 */
export function validateBuyer(body) {
  const b = body ?? {};
  const name = text(b.name);
  const contact = text(b.contact);
  const businessName = text(b.businessName);
  const lookingFor1 = text(b.lookingFor1);
  const lookingFor2 = text(b.lookingFor2);

  if (!name || !contact) return fail(MSG.required);
  if ([name, businessName, lookingFor1, lookingFor2].some(tooLong)) return fail(MSG.required);
  if (!validContact(contact)) return fail(MSG.contact);
  if (!lookingFor1) return fail(MSG.title);
  const pin = readPin(b);
  if (!pin) return fail(MSG.pin);

  return {
    ok: true,
    value: {
      name,
      contact,
      businessName: businessName || null,
      lookingFor1,
      lookingFor2: lookingFor2 || null,
      x: pin.x,
      y: pin.y,
    },
  };
}

/**
 * Validates a seller payload (1-5 listings, unique titles, valid prices, pin).
 * @param {object} body
 * @returns {{ok:true,value:object}|{ok:false,message:string}}
 */
export function validateSeller(body) {
  const b = body ?? {};
  const name = text(b.name);
  const contact = text(b.contact);
  const address = text(b.address);
  const businessName = text(b.businessName);

  if (!name || !contact || !address || !businessName) return fail(MSG.required);
  if ([name, address, businessName].some(tooLong)) return fail(MSG.required);
  if (!validContact(contact)) return fail(MSG.contact);
  if (!Array.isArray(b.listings) || b.listings.length < 1 || b.listings.length > MAX_LISTINGS) {
    return fail(MSG.required);
  }

  const listings = [];
  for (const l of b.listings) {
    const title = text(l?.title);
    if (!title || tooLong(title)) return fail(MSG.required);
    const raw = l.price;
    const price = typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== '') ? Number(raw) : NaN;
    if (!Number.isFinite(price) || price <= 0 || price > 100000) return fail(MSG.price);
    listings.push({ title, titleKey: normalizeTitle(title), price });
  }
  if (new Set(listings.map((l) => l.titleKey)).size !== listings.length) return fail(MSG.duplicateTitle);

  const pin = readPin(b);
  if (!pin) return fail(MSG.pin);

  return {
    ok: true,
    value: { name, contact, address, businessName, businessKey: normalizeTitle(businessName), x: pin.x, y: pin.y, listings },
  };
}
