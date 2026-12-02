const LEVEL_GAP = 160;
const LEAF_GAP = 90;
const PAD_X = 70;
const PAD_Y = 70;
const PAD_RIGHT = 120;

export function layoutTree(tree) {
  const nodes = [];
  const edges = [];
  let leafCount = 0;
  let maxDepth = 0;

  function place({ id, name, children }, depth) {
    const placedChildren = children.map((child) => place(child, depth + 1));
    const x = PAD_X + depth * LEVEL_GAP;
    const y = placedChildren.length
      ? (placedChildren[0].y + placedChildren.at(-1).y) / 2
      : PAD_Y + leafCount++ * LEAF_GAP;
    const node = { id, name, x, y, depth, isRoot: depth === 0 };

    nodes.push(node);
    maxDepth = Math.max(maxDepth, depth);
    for (const child of placedChildren) {
      edges.push({ fromId: id, toId: child.id, x1: x, y1: y, x2: child.x, y2: child.y });
    }
    return node;
  }

  place(tree, 0);
  return {
    nodes,
    edges,
    width: PAD_X + maxDepth * LEVEL_GAP + PAD_RIGHT,
    height: 2 * PAD_Y + (leafCount - 1) * LEAF_GAP,
  };
}
