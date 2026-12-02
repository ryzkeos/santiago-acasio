import { beforeEach, expect, test, vi } from 'vitest';
import { CharacterTree } from '../src/tree/CharacterTree.js';
import { TreeError } from '../src/tree/messages.js';
import { cleanName, isValidName, normalizeName } from '../src/tree/normalize.js';
import { makeSeedTree, SEED_ROWS } from './fixtures.js';

const preorder = [
  'X-Men', 'Professor X', 'Cyclops', 'Cable', 'Hope Summers', 'Jean Grey', 'Wolverine', 'X-23', 'Storm',
];
const hopePath = ['X-Men', 'Professor X', 'Cyclops', 'Cable', 'Hope Summers'];
const names = (refs) => refs.map((ref) => ref.name);
const errorCode = (code) => expect.objectContaining({ code });
const withRow = (id, changes) => SEED_ROWS.map((row) => row.id === id ? { ...row, ...changes } : row);

let tree;
beforeEach(() => {
  tree = makeSeedTree();
});

test('fromRows builds the seed with the prescribed root and children', () => {
  expect(tree.root.name).toBe('X-Men');
  expect(tree.name).toBe('X-Men');
  expect(tree.countNodes()).toBe(9);
  expect(names(tree.root.children)).toEqual(['Professor X', 'Wolverine', 'Storm']);
  expect(Object.keys(tree.root).sort()).toEqual(['children', 'id', 'name', 'normalizedName']);
});

test('fromRows sorts children by ID without mutating the input', () => {
  const rows = [...SEED_ROWS].reverse();
  const rebuilt = CharacterTree.fromRows(rows);

  expect(names(rebuilt.search('Magneto').visitOrder)).toEqual(preorder);
  expect(rows.map((row) => row.id)).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
});

test.each([
  ['non-array input', null],
  ['empty rows', []],
  ['no root', withRow(1, { parent_id: 2 })],
  ['two roots', withRow(2, { parent_id: null })],
  ['missing parent', withRow(5, { parent_id: 99 })],
  ['two-node cycle', withRow(8, { parent_id: 9 })],
  ['duplicate id', withRow(9, { id: 8 })],
  ['non-integer id', withRow(9, { id: 9.5 })],
  ['blank name', withRow(9, { name: '   ' })],
  ['invalid name', withRow(9, { name: 'Hope <Summers>' })],
  ['duplicate normalized name', withRow(9, { name: '  jean   GREY ' })],
  ['six nodes', SEED_ROWS.slice(0, 6)],
])('fromRows rejects %s with a diagnostic', (_label, rows) => {
  expect(() => CharacterTree.fromRows(rows)).toThrow(errorCode('INVALID_TREE'));
  expect(() => CharacterTree.fromRows(rows)).toThrow(expect.objectContaining({ detail: expect.any(String) }));
});

test('names collapse whitespace, preserve display case, and enforce the allowed grammar', () => {
  expect(cleanName('  hope\t  SUMMERS ')).toBe('hope SUMMERS');
  expect(normalizeName('  hope   SUMMERS ')).toBe('hope summers');
  expect(cleanName(null)).toBe('');
  for (const name of ['Mr. Sinister', "D'Ken", 'X-23', 'x'.repeat(40)]) expect(isValidName(name)).toBe(true);
  for (const name of ['', '<b>', 'x'.repeat(41)]) expect(isValidName(name)).toBe(false);
});

test('search stops at a deep match and reports actual pre-order visits', () => {
  const { node, visitOrder } = tree.search('  hope   SUMMERS ');
  expect(node.id).toBe(9);
  expect(names(visitOrder)).toEqual(hopePath);
  expect(visitOrder.at(-1)).toEqual({ id: 9, name: 'Hope Summers' });
});

test('search finds the root in one visit', () => {
  const { node, visitOrder } = tree.search('x-men');
  expect(node.id).toBe(1);
  expect(visitOrder).toEqual([{ id: 1, name: 'X-Men' }]);
});

test('search visits the entire tree when a name is missing', () => {
  const { node, visitOrder } = tree.search('Magneto');
  expect(node).toBeNull();
  expect(names(visitOrder)).toEqual(preorder);
});

test('search and findPath reject an empty name', () => {
  expect(() => tree.search(' ')).toThrow(errorCode('NAME_REQUIRED'));
  expect(() => tree.findPath(null)).toThrow(errorCode('NAME_REQUIRED'));
});

test('findPath backtracks across branches while retaining the full visit order', () => {
  expect(names(tree.findPath('X-Men').path)).toEqual(['X-Men']);
  expect(names(tree.findPath('Hope Summers').path)).toEqual(hopePath);
  const { path, visitOrder } = tree.findPath('Storm');
  expect(path).toEqual([{ id: 1, name: 'X-Men' }, { id: 4, name: 'Storm' }]);
  expect(names(visitOrder)).toEqual(preorder);
});

test('findPath returns null and all visits for a missing name', () => {
  const { path, visitOrder } = tree.findPath('Magneto');
  expect(path).toBeNull();
  expect(names(visitOrder)).toEqual(preorder);
});

test('getAllPaths enumerates distinct root-to-leaf paths in DFS order', () => {
  expect(tree.getAllPaths().map(names)).toEqual([
    hopePath,
    ['X-Men', 'Professor X', 'Jean Grey'],
    ['X-Men', 'Wolverine', 'X-23'],
    ['X-Men', 'Storm'],
  ]);
});

test('addNode appends a new child under the root', () => {
  const node = tree.addNode('  Beast ', 'x-men', 10);
  expect(node).toMatchObject({ id: 10, name: 'Beast', normalizedName: 'beast', children: [] });
  expect(tree.countNodes()).toBe(10);
  expect(names(tree.getAllPaths().at(-1))).toEqual(['X-Men', 'Beast']);
});

test('addNode extends the previous leaf path when adding under a character', () => {
  tree.addNode('Nightcrawler', 'storm', 10);
  const paths = tree.getAllPaths().map(names);
  expect(paths).not.toContainEqual(['X-Men', 'Storm']);
  expect(paths).toContainEqual(['X-Men', 'Storm', 'Nightcrawler']);
});

test.each([
  ['  cyclops ', 'Storm', 'DUPLICATE_NAME'],
  ['Rogue', 'Nobody', 'NOT_FOUND'],
  ['', '', 'NAME_REQUIRED'],
  ['<x>', '', 'INVALID_NAME'],
  ['Rogue', ' ', 'PARENT_REQUIRED'],
  ['Storm', 'Nobody', 'DUPLICATE_NAME'],
])('addNode(%j, %j) fails with %s without changing the tree', (name, parent, code) => {
  const before = tree.toJSON();
  expect(() => tree.addNode(name, parent, 10)).toThrow(errorCode(code));
  expect(tree.toJSON()).toEqual(before);
});

test('deleteNode removes a leaf and leaves its parent searchable as a leaf', () => {
  expect(tree.deleteNode('Hope Summers')).toEqual({ id: 9, name: 'Hope Summers' });
  expect(tree.countNodes()).toBe(8);
  expect(tree.search('Hope Summers').node).toBeNull();
  expect(tree.isLeaf(tree.search('Cable').node)).toBe(true);
});

test.each([
  ['Cyclops', 'HAS_CHILDREN'],
  ['X-Men', 'ROOT_PROTECTED'],
  ['Magneto', 'NOT_FOUND'],
  [' ', 'NAME_REQUIRED'],
])('deleteNode(%j) fails with %s without changing the tree', (name, code) => {
  const before = tree.toJSON();
  expect(() => tree.deleteNode(name)).toThrow(errorCode(code));
  expect(tree.toJSON()).toEqual(before);
});

test('deleteNode keeps seven nodes and checks root and children before the minimum', () => {
  tree.deleteNode('Hope Summers');
  tree.deleteNode('X-23');
  const before = tree.toJSON();

  expect(tree.countNodes()).toBe(7);
  expect(() => tree.deleteNode('Storm')).toThrow(errorCode('MIN_NODES'));
  expect(() => tree.deleteNode('Professor X')).toThrow(errorCode('HAS_CHILDREN'));
  expect(() => tree.deleteNode('X-Men')).toThrow(errorCode('ROOT_PROTECTED'));
  expect(tree.toJSON()).toEqual(before);
});

test('planAdd, planDelete and planRename describe changes while leaving the tree intact', () => {
  const before = tree.toJSON();
  expect(tree.planAdd('  Beast ', ' X-MEN ')).toEqual({ name: 'Beast', normalizedName: 'beast', parent: tree.root });
  expect(tree.planDelete('Hope Summers')).toEqual({
    node: tree.search('Hope Summers').node,
    parent: tree.search('Cable').node,
  });
  expect(tree.planRename('Jean Grey', 'Phoenix')).toEqual({
    node: tree.search('Jean Grey').node,
    name: 'Phoenix',
    normalizedName: 'phoenix',
    isRoot: false,
  });
  expect(tree.toJSON()).toEqual(before);
});

test('applyDelete rejects a plan already applied without splicing a sibling', () => {
  const plan = tree.planDelete('Storm');
  tree.applyDelete(plan);
  const before = tree.toJSON();
  expect(() => tree.applyDelete(plan)).toThrow();
  expect(tree.toJSON()).toEqual(before);
});

test('checkDelete reports eligibility and the exact domain error', () => {
  expect(tree.checkDelete('Hope Summers')).toEqual({ allowed: true });
  expect(tree.checkDelete('Cyclops')).toEqual({
    allowed: false,
    code: 'HAS_CHILDREN',
    message: 'Cannot delete: the character has children.',
  });
  expect(() => tree.planDelete('Cyclops')).toThrow(TreeError);
});

test('checkDelete propagates unexpected exceptions', () => {
  const failure = new TypeError('unexpected plan failure');
  const planDelete = vi.spyOn(tree, 'planDelete').mockImplementation(() => { throw failure; });
  try {
    expect(() => tree.checkDelete('Storm')).toThrow(failure);
  } finally {
    planDelete.mockRestore();
  }
});

test('applyRename updates search and paths while keeping the original node ID', () => {
  expect(tree.applyRename(tree.planRename('Jean Grey', ' Phoenix '))).toEqual({ id: 6, name: 'Phoenix' });
  expect(tree.search('phoenix').node.id).toBe(6);
  expect(tree.search('Jean Grey').node).toBeNull();
  expect(tree.getAllPaths().map(names)).toContainEqual(['X-Men', 'Professor X', 'Phoenix']);
});

test.each([
  ['Cyclops', 'storm', 'DUPLICATE_NAME'],
  ['Magneto', 'X', 'NOT_FOUND'],
  ['Magneto', '', 'NOT_FOUND'],
  ['Storm', '', 'NAME_REQUIRED'],
  ['Storm', '<x>', 'INVALID_NAME'],
  ['', '<x>', 'NAME_REQUIRED'],
])('planRename(%j, %j) fails with %s without changing the tree', (name, newName, code) => {
  const before = tree.toJSON();
  expect(() => tree.planRename(name, newName)).toThrow(errorCode(code));
  expect(tree.toJSON()).toEqual(before);
});

test('planRename allows a case-only change', () => {
  const plan = tree.planRename('Cyclops', 'CYCLOPS');
  expect(tree.applyRename(plan)).toEqual({ id: 5, name: 'CYCLOPS' });
  expect(tree.search('cyclops').node.normalizedName).toBe('cyclops');
});

test('renaming the root changes the group name', () => {
  const plan = tree.planRename('X-Men', 'Uncanny X-Men');
  expect(plan.isRoot).toBe(true);
  tree.applyRename(plan);
  expect(tree.name).toBe('Uncanny X-Men');
});

test('countNodes and toJSON can operate on a subtree', () => {
  const { node } = tree.search('Cable');
  expect(tree.countNodes(node)).toBe(2);
  expect(tree.toJSON(node)).toEqual({
    id: 8,
    name: 'Cable',
    children: [{ id: 9, name: 'Hope Summers', children: [] }],
  });
});
