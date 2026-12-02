import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stack, StackUnderflowError } from '../ds/Stack.js';

test('T-01: push A, B, C then pop returns C; size 2; peek B', () => {
  const s = new Stack();
  s.push('A');
  s.push('B');
  s.push('C');
  assert.equal(s.pop(), 'C');
  assert.equal(s.size(), 2);
  assert.equal(s.peek(), 'B');
});

test('T-02: pop and peek on an empty stack throw StackUnderflowError', () => {
  const s = new Stack();
  assert.throws(() => s.pop(), StackUnderflowError);
  assert.throws(() => s.peek(), StackUnderflowError);
});

test('isEmpty and size track pushes and pops', () => {
  const s = new Stack();
  assert.equal(s.isEmpty(), true);
  s.push(1);
  assert.equal(s.isEmpty(), false);
  s.pop();
  assert.equal(s.isEmpty(), true);
  assert.equal(s.size(), 0);
});

test('toArray lists top first and leaves the stack unchanged', () => {
  const s = new Stack();
  ['A', 'B', 'C'].forEach((x) => s.push(x));
  assert.deepEqual(s.toArray(), ['C', 'B', 'A']);
  assert.equal(s.size(), 3);
  assert.equal(s.peek(), 'C');
});

test('internals are private', () => {
  const s = new Stack();
  s.push('A');
  assert.equal(s.top, undefined);
  assert.deepEqual(Object.keys(s), []);
});
