import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStack, removeById, updateById, findAll } from '../services/stackOps.js';

// A at the bottom, D on top → top-first order is D, C, B, A.
const make = () => buildStack(['A', 'B', 'C', 'D'].map((title, i) => ({ id: i + 1, title })));
const titles = (s) => s.toArray().map((x) => x.title);

test('buildStack keeps bottom-first rows in order', () => {
  assert.deepEqual(titles(make()), ['D', 'C', 'B', 'A']);
});

test('T-04: remove B from the middle → D, C, A with the expected steps', () => {
  const s = make();
  const { removed, steps } = removeById(s, 2);
  assert.equal(removed.title, 'B');
  assert.deepEqual(titles(s), ['D', 'C', 'A']);
  assert.deepEqual(steps.map((x) => x.text), [
    'pop D → temp',
    'pop C → temp',
    'pop B → removed',
    'push C ← temp',
    'push D ← temp',
  ]);
});

test('remove the top item needs no temp moves', () => {
  const s = make();
  const { removed, steps } = removeById(s, 4);
  assert.equal(removed.title, 'D');
  assert.deepEqual(titles(s), ['C', 'B', 'A']);
  assert.equal(steps.length, 1);
});

test('remove the bottom item moves everything else and back', () => {
  const s = make();
  const { removed, steps } = removeById(s, 1);
  assert.equal(removed.title, 'A');
  assert.deepEqual(titles(s), ['D', 'C', 'B']);
  assert.equal(steps.length, 7);
});

test('T-06: remove a missing id → null and order unchanged', () => {
  const s = make();
  const { removed } = removeById(s, 99);
  assert.equal(removed, null);
  assert.deepEqual(titles(s), ['D', 'C', 'B', 'A']);
});

test('remove from an empty stack → null, no error', () => {
  const s = buildStack();
  assert.equal(removeById(s, 1).removed, null);
  assert.equal(s.size(), 0);
});

test('T-05: edit C keeps its position', () => {
  const s = make();
  const { updated } = updateById(s, 3, { title: 'C2' });
  assert.equal(updated.title, 'C2');
  assert.deepEqual(titles(s), ['D', 'C2', 'B', 'A']);
});

test('update cannot change the id; missing id → null', () => {
  const s = make();
  assert.equal(updateById(s, 3, { id: 50, title: 'X' }).updated.id, 3);
  assert.equal(updateById(s, 99, { title: 'Y' }).updated, null);
  assert.deepEqual(titles(s), ['D', 'X', 'B', 'A']);
});

test('findAll returns matches top first', () => {
  const s = make();
  assert.deepEqual(findAll(s, (x) => x.id % 2 === 0).map((x) => x.title), ['D', 'B']);
  assert.equal(findAll(s).length, 4);
});
