import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { CharacterTree } from '../src/tree/CharacterTree.js';
import { makeSeedTree } from './fixtures.js';

test('suggestions preserve DFS order for equal ranks and include match paths', () => {
  const result = makeSeedTree().suggest('c');
  expect(result).toMatchObject({ query: 'c', totalMatches: 2, visitedCount: 9 });
  expect(result.matches.map(({ name }) => name)).toEqual(['Cyclops', 'Cable']);
  expect(result.matches[1].path.map(({ name }) => name)).toEqual(['X-Men', 'Professor X', 'Cyclops', 'Cable']);
});

test('suggestions rank name prefixes ahead of word prefixes and substrings', () => {
  expect(makeSeedTree().suggest('s').matches.map(({ name }) => name))
    .toEqual(['Storm', 'Hope Summers', 'Professor X', 'Cyclops']);
});

test('suggestions normalize input and skip traversal for a blank query', () => {
  const tree = makeSeedTree();
  expect(tree.suggest('  CY ').matches.map(({ name }) => name)).toEqual(['Cyclops']);
  expect(tree.suggest('  ')).toEqual({ query: '', matches: [], totalMatches: 0, visitedCount: 0 });
});

test('suggestions preserve totals when the returned list is capped', () => {
  const tree = makeSeedTree();
  for (let i = 0; i < 10; i++) tree.addNode(`Zed ${i}`, 'Storm', 10 + i);
  const result = tree.suggest('z');
  expect(result.matches).toHaveLength(8);
  expect(result).toMatchObject({ totalMatches: 10, visitedCount: 19 });
});

test('suggestion paths are independent and leave the tree unchanged', () => {
  const tree = makeSeedTree();
  const before = tree.toJSON();
  const { matches } = tree.suggest('c');
  matches[0].path.pop();
  expect(matches[1].path).toHaveLength(4);
  expect(tree.toJSON()).toEqual(before);
});

test('relates characters through the lowest shared ancestor using two root paths', () => {
  const result = makeSeedTree().relate('Jean Grey', 'Hope Summers');
  expect(result).toMatchObject({ a: { name: 'Jean Grey' }, b: { name: 'Hope Summers' },
    ancestor: { name: 'Professor X' }, distance: 4, upSteps: 1, downSteps: 3, kind: 'shared', visitedCount: 11, totalNodes: 9 });
  expect(result.route.map(({ name }) => name)).toEqual(['Jean Grey', 'Professor X', 'Cyclops', 'Cable', 'Hope Summers']);
  expect(result.pathA.map(({ name }) => name)).toEqual(['X-Men', 'Professor X', 'Jean Grey']);
  expect(result.pathB.map(({ name }) => name)).toEqual(['X-Men', 'Professor X', 'Cyclops', 'Cable', 'Hope Summers']);
});

test.each([
  ['Cyclops', 'Hope Summers', 'ancestor', 2, 'Cyclops'],
  ['Hope Summers', 'Cyclops', 'descendant', 2, 'Cyclops'],
  ['X-Men', 'Storm', 'ancestor', 1, 'X-Men'],
  ['Storm', 'storm', 'same', 0, 'Storm'],
  ['X-23', 'Storm', 'shared', 3, 'X-Men'],
])('relates %s to %s', (a, b, kind, distance, ancestor) => {
  const result = makeSeedTree().relate(a, b);
  expect(result).toMatchObject({ kind, distance, ancestor: { name: ancestor } });
  expect(result.route).toHaveLength(distance + 1);
});

test.each([
  ['', '', 'NAME_REQUIRED', 'a'],
  ['Magneto', '', 'NAME_REQUIRED', 'b'],
  ['Magneto', 'Rogue', 'NOT_FOUND', 'a'],
  ['Storm', 'Magneto', 'NOT_FOUND', 'b'],
])('preserves relationship validation order for %j and %j', (a, b, code, field) => {
  expect(() => makeSeedTree().relate(a, b)).toThrow(expect.objectContaining({ code, field }));
});

const group = 'Fantastic Four';
const characters = [
  { name: 'Mister Fantastic', parentName: group },
  { name: 'Invisible Woman', parentName: group },
  { name: 'The Thing', parentName: 'Mister Fantastic' },
  { name: 'Franklin Richards', parentName: 'Mister Fantastic' },
  { name: 'Human Torch', parentName: 'Invisible Woman' },
  { name: 'Valeria Richards', parentName: 'Invisible Woman' },
];

test('builds a valid starter tree and ignores wholly blank rows', () => {
  const tree = CharacterTree.buildGroup(' Fantastic Four ', [{ name: ' ', parentName: '' }, ...characters]);
  expect(tree.root.id).toBe(0);
  expect(tree.countNodes()).toBe(7);
  expect(tree.getAllPaths().map((path) => path.map(({ name }) => name))).toEqual([
    [group, 'Mister Fantastic', 'The Thing'], [group, 'Mister Fantastic', 'Franklin Richards'],
    [group, 'Invisible Woman', 'Human Torch'], [group, 'Invisible Woman', 'Valeria Richards'],
  ]);
});

test.each([[5, 'GROUP_TOO_SMALL'], [21, 'GROUP_TOO_LARGE']])('rejects a starter group with %d characters', (count, code) => {
  const rows = Array.from({ length: count }, (_, i) => ({ name: `Member ${i}`, parentName: group }));
  expect(() => CharacterTree.buildGroup(group, rows)).toThrow(expect.objectContaining({ code }));
});

test.each([
  [4, { name: 'The Thing', parentName: group }, 'DUPLICATE_NAME'],
  [2, { name: 'Invisible Woman', parentName: 'Human Torch' }, 'PARENT_NOT_EARLIER'],
  [3, { name: 'The Thing', parentName: '' }, 'PARENT_REQUIRED'],
  [5, { name: '<x>', parentName: group }, 'INVALID_NAME'],
])('reports the first starter error at the original row %d', (row, replacement, code) => {
  const rows = [...characters];
  rows.splice(row - 1, 1, replacement);
  rows.unshift({ name: '', parentName: '' });
  expect(() => CharacterTree.buildGroup(group, rows)).toThrow(expect.objectContaining({ code, row: row + 1 }));
});

test.each([['', 'GROUP_NAME_REQUIRED'], ['<x>', 'INVALID_NAME'], [group, 'GROUP_NAME_TAKEN']])(
  'validates the group name %j before checking its size', (name, code) => {
    expect(() => CharacterTree.buildGroup(name, [], { isGroupNameTaken: (value) => value === 'fantastic four' }))
      .toThrow(expect.objectContaining({ code }));
  },
);

test('documents suggestion and relationship traversal complexity', () => {
  const source = readFileSync(new URL('../src/tree/CharacterTree.js', import.meta.url), 'utf8');
  for (const method of ['suggest', 'relate']) {
    expect(CharacterTree.prototype[method]).toBeTypeOf('function');
    expect(source).toMatch(new RegExp(`/\\*\\*(?:(?!\\*/)[\\s\\S])*(?:@complexity|Time:)(?:(?!\\*/)[\\s\\S])*\\*/\\s+${method}\\(`));
  }
});
