import { expect, test } from 'vitest';
import { makeSeedTree } from '../../../../server/tests/fixtures.js';
import { layoutTree } from './layoutTree.js';

test('lays out the seeded tree in depth columns with one edge per child', () => {
  const { nodes, edges, width, height } = layoutTree(makeSeedTree().toJSON());

  expect(nodes).toHaveLength(9);
  expect(edges).toHaveLength(8);
  expect({ width, height }).toEqual({ width: 830, height: 410 });
  expect(nodes.find(({ isRoot }) => isRoot)).toEqual({ id: 1, name: 'X-Men', x: 70, y: 227.5, depth: 0, isRoot: true });
  expect(nodes.find(({ name }) => name === 'Hope Summers')).toMatchObject({ x: 710, y: 70, depth: 4 });
  expect(edges).toContainEqual({ fromId: 8, toId: 9, x1: 550, y1: 70, x2: 710, y2: 70 });
  for (const node of nodes) expect(node.x).toBe(70 + node.depth * 160);
});

test('gives leaf rows a 90 px gap in tree order without overlapping nodes', () => {
  const { nodes } = layoutTree(makeSeedTree().toJSON());
  const positions = new Set(nodes.map(({ x, y }) => `${x},${y}`));

  expect(positions.size).toBe(9);
  expect(['Hope Summers', 'Jean Grey', 'X-23', 'Storm'].map((leaf) => nodes.find(({ name }) => name === leaf).y))
    .toEqual([70, 160, 250, 340]);
});

test('centres each parent between its first and last child', () => {
  const { nodes, edges } = layoutTree(makeSeedTree().toJSON());

  for (const node of nodes) {
    const children = edges.filter(({ fromId }) => fromId === node.id);
    if (!children.length) continue;
    expect(node.y).toBe((children[0].y2 + children.at(-1).y2) / 2);
  }
});

test('leaves the API tree unchanged and produces the same layout on repeated calls', () => {
  const tree = makeSeedTree().toJSON();
  const before = structuredClone(tree);

  expect(layoutTree(tree)).toEqual(layoutTree(tree));
  expect(tree).toEqual(before);
});

test('grows one column for a deeper child and one row for a second leaf', () => {
  const tree = makeSeedTree();
  const original = layoutTree(tree.toJSON());
  tree.addNode('Rachel Summers', 'Hope Summers', 10);
  const deeper = layoutTree(tree.toJSON());
  tree.addNode('Rogue', 'Hope Summers', 11);
  const wider = layoutTree(tree.toJSON());

  expect(deeper.width).toBe(original.width + 160);
  expect(deeper.height).toBe(original.height);
  expect(wider.width).toBe(deeper.width);
  expect(wider.height).toBe(deeper.height + 90);
});
