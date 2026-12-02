import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveCover, MAX_COVER_BYTES } from '../services/covers.js';

const dir = () => mkdtempSync(join(tmpdir(), 'cbis-covers-'));
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const dataUrl = (type, bytes) => `data:${type};base64,${bytes.toString('base64')}`;

test('saveCover writes a PNG and returns its /uploads path', () => {
  const d = dir();
  const path = saveCover(dataUrl('image/png', PNG), d);
  assert.match(path, /^\/uploads\/[\w-]+\.png$/);
  assert.deepEqual(readFileSync(join(d, path.split('/').pop())), PNG);
});

test('saveCover accepts a JPG', () => {
  assert.match(saveCover(dataUrl('image/jpeg', JPG), dir()), /\.jpg$/);
});

test('saveCover rejects other file types', () => {
  assert.throws(() => saveCover(dataUrl('image/gif', Buffer.from('GIF89a')), dir()), /JPG or PNG/);
  assert.throws(() => saveCover('not a data url', dir()), /JPG or PNG/);
});

test('saveCover rejects bytes that do not match the declared type', () => {
  assert.throws(() => saveCover(dataUrl('image/png', JPG), dir()), /JPG or PNG/);
  assert.throws(() => saveCover(dataUrl('image/jpeg', Buffer.from('<svg></svg>')), dir()), /JPG or PNG/);
});

test('saveCover rejects files over 2 MB', () => {
  const big = Buffer.concat([JPG, Buffer.alloc(MAX_COVER_BYTES)]);
  assert.throws(() => saveCover(dataUrl('image/jpeg', big), dir()), /2 MB/);
});
