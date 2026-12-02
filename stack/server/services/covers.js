import { mkdirSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Cover images (SPEC: JPG/PNG, max 2 MB). The form sends the file as a data URL in the JSON body,
// so no upload library is needed. Files live in server/uploads/ and are served at /uploads/.
export const UPLOAD_DIR = fileURLToPath(new URL('../uploads/', import.meta.url));
export const MAX_COVER_BYTES = 2 * 1024 * 1024;

// The first bytes of each allowed type, so a renamed file can't pass as an image.
const TYPES = {
  'image/png': { ext: 'png', magic: [0x89, 0x50, 0x4e, 0x47] },
  'image/jpeg': { ext: 'jpg', magic: [0xff, 0xd8, 0xff] },
};

const bad = (message) => Object.assign(new Error(message), { status: 400 });

// Check a data URL, write the file, return the path the client loads it from.
export function saveCover(dataUrl, dir = UPLOAD_DIR) {
  const match = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  const type = match && TYPES[match[1]];
  if (!type) throw bad('Cover must be a JPG or PNG image');

  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > MAX_COVER_BYTES) throw bad('Cover must be 2 MB or less');
  if (!type.magic.every((b, i) => bytes[i] === b)) throw bad('Cover must be a JPG or PNG image');

  const name = `${randomUUID()}.${type.ext}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), bytes);
  return `/uploads/${name}`;
}
