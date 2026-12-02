import { MIN_NODES, TreeError } from './messages.js';
import { cleanName, isValidName, normalizeName } from './normalize.js';
import { TreeNode } from './TreeNode.js';

/** @typedef {{ id: number, name: string }} Ref */
/** @typedef {{ id: number, name: string, parent_id: number | null }} Row */
/** @typedef {{ name: string, normalizedName: string, parent: TreeNode }} AddPlan */
/** @typedef {{ node: TreeNode, parent: TreeNode }} DeletePlan */
/** @typedef {{ node: TreeNode, name: string, normalizedName: string, isRoot: boolean }} RenamePlan */
/** @typedef {{ id: number, name: string, children: SerializedNode[] }} SerializedNode */

function toRef(node) {
  return { id: node.id, name: node.name };
}

function requiredTarget(name) {
  const target = normalizeName(name);
  if (!target) throw new TreeError('NAME_REQUIRED');
  return target;
}

// N is the number of nodes visited in the worst case, H the tree height,
// P the total refs returned across all paths, and C the parent's child count.
export class CharacterTree {
  /**
   * Creates a tree around its supplied root. O(1) time and space.
   * @param {TreeNode} root The group's root node.
   */
  constructor(root) {
    this.root = root;
  }

  /** Builds a starter tree in form order before assigning persistent IDs.
   * Time: O(R·N). Space: O(N), where R is the submitted row count.
   */
  static buildGroup(groupName, rows, { isGroupNameTaken = () => false } = {}) {
    const name = cleanName(groupName);
    if (!name) throw new TreeError('GROUP_NAME_REQUIRED');
    if (!isValidName(name)) throw new TreeError('INVALID_NAME');
    if (isGroupNameTaken(normalizeName(name))) throw new TreeError('GROUP_NAME_TAKEN');

    const filled = [];
    for (const [index, { name, parentName }] of rows.entries()) {
      if (!cleanName(name) && !cleanName(parentName)) continue;
      filled.push({ name, parentName, row: index + 1 });
      if (filled.length > 20) throw new TreeError('GROUP_TOO_LARGE');
    }
    if (filled.length < MIN_NODES - 1) throw new TreeError('GROUP_TOO_SMALL');

    const tree = new CharacterTree(new TreeNode(0, name));
    for (const [index, entry] of filled.entries()) {
      try {
        tree.addNode(entry.name, entry.parentName, -(index + 1));
      } catch (error) {
        if (!(error instanceof TreeError)) throw error;
        throw new TreeError(error.code === 'NOT_FOUND' ? 'PARENT_NOT_EARLIER' : error.code, { row: entry.row });
      }
    }
    return tree;
  }

  /**
   * Rebuilds and validates a group. The ID map is only used during construction
   * to wire parent and child nodes. O(N log N) time and O(N) space.
   * @param {Row[]} rows Rows for one group, in any order.
   * @returns {CharacterTree} The rebuilt tree with children in ascending ID order.
   * @throws {TreeError} INVALID_TREE if the rows do not form a valid group.
   */
  static fromRows(rows) {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new TreeError('INVALID_TREE', { detail: 'Expected a non-empty array of rows.' });
    }

    const nodesById = new Map();
    const names = new Set();
    let root;

    for (const row of rows) {
      if (!Number.isInteger(row?.id)) {
        throw new TreeError('INVALID_TREE', { detail: 'Each row must have an integer ID.' });
      }
      if (typeof row.name !== 'string' || !isValidName(row.name)) {
        throw new TreeError('INVALID_TREE', { detail: `Node ${row.id} has an invalid name.` });
      }
      const node = new TreeNode(row.id, row.name);
      if (nodesById.has(node.id) || names.has(node.normalizedName)) {
        throw new TreeError('INVALID_TREE', { detail: `Duplicate ID or normalized name on node ${node.id}.` });
      }
      nodesById.set(node.id, node);
      names.add(node.normalizedName);

      if (row.parent_id === null) {
        if (root) throw new TreeError('INVALID_TREE', { detail: 'The group has multiple roots.' });
        root = node;
      }
    }
    if (!root) throw new TreeError('INVALID_TREE', { detail: 'The group has no root.' });

    for (const { id, parent_id } of [...rows].sort((a, b) => a.id - b.id)) {
      if (parent_id === null) continue;
      const parent = nodesById.get(parent_id);
      if (!parent) {
        throw new TreeError('INVALID_TREE', { detail: `Parent ${parent_id} is missing for node ${id}.` });
      }
      parent.children.push(nodesById.get(id));
    }

    const tree = new CharacterTree(root);
    const count = tree.countNodes();
    if (count !== rows.length) {
      // With exactly one parent per non-root node, cycles can only be disconnected.
      throw new TreeError('INVALID_TREE', { detail: 'Some nodes are unreachable from the root.' });
    }
    if (count < MIN_NODES) {
      throw new TreeError('INVALID_TREE', { detail: `The group has fewer than ${MIN_NODES} nodes.` });
    }
    return tree;
  }

  /**
   * Reads the current group name. O(1) time and space.
   * @returns {string} The root's display name.
   */
  get name() {
    return this.root.name;
  }

  /**
   * Searches by normalized name using pre-order DFS. O(N) time and O(H) stack
   * space plus O(N) for the visit list.
   * @param {string} name Name to search for.
   * @returns {{ node: TreeNode | null, visitOrder: Ref[] }} Match and actual visits.
   */
  search(name) {
    const target = requiredTarget(name);
    const visitOrder = [];
    const node = this.#dfs(this.root, target, visitOrder);
    return { node, visitOrder };
  }

  #dfs(node, target, visits) {
    visits?.push(toRef(node));
    if (node.normalizedName === target) return node;

    for (const child of node.children) {
      const match = this.#dfs(child, target, visits);
      if (match) return match;
    }
    return null;
  }

  /** Collects ranked matches and copies their root paths using pre-order DFS.
   * Time: O(N·k + M·H). Space: O(H + M·H), where k is query length and M is matches.
   */
  suggest(query, limit = 8) {
    const q = normalizeName(query);
    if (!q) return { query: q, matches: [], totalMatches: 0, visitedCount: 0 };

    const ranks = [[], [], []];
    const path = [];
    let visitedCount = 0;

    function visit(node) {
      visitedCount++;
      const ref = toRef(node);
      path.push(ref);
      const { normalizedName } = node;
      if (normalizedName.includes(q)) {
        const rank = normalizedName.startsWith(q) ? 0 : normalizedName.split(' ').some((word) => word.startsWith(q)) ? 1 : 2;
        ranks[rank].push({ ...ref, path: [...path] });
      }
      for (const child of node.children) visit(child);
      path.pop();
    }

    visit(this.root);
    const ranked = ranks.flat();
    return { query: q, matches: ranked.slice(0, limit), totalMatches: ranked.length, visitedCount };
  }

  /**
   * Finds a root-to-node path with backtracking DFS. O(N) time and O(H) stack
   * and path space plus O(N) for the visit list.
   * @param {string} name Name of the path's destination.
   * @returns {{ path: Ref[] | null, visitOrder: Ref[] }} Path and actual visits.
   */
  findPath(name) {
    const target = requiredTarget(name);
    const path = [];
    const visitOrder = [];
    const found = this.#pathTo(this.root, target, path, (node) => visitOrder.push(toRef(node)));
    return { path: found ? path.map(toRef) : null, visitOrder };
  }

  #pathTo(node, target, path, onVisit) {
    path.push(node);
    onVisit?.(node);
    if (node.normalizedName === target) return true;

    for (const child of node.children) {
      if (this.#pathTo(child, target, path, onVisit)) return true;
    }
    path.pop();
    return false;
  }

  /** Finds the lowest common ancestor with two backtracking DFS root paths.
   * Time: O(N). Space: O(H), including the paths and route.
   */
  relate(nameA, nameB) {
    const aTarget = normalizeName(nameA);
    const bTarget = normalizeName(nameB);
    if (!aTarget) throw new TreeError('NAME_REQUIRED', { field: 'a' });
    if (!bTarget) throw new TreeError('NAME_REQUIRED', { field: 'b' });

    let visitedCount = 0;
    const countVisit = () => { visitedCount++; };
    const pathTo = (target, field) => {
      const path = [];
      if (!this.#pathTo(this.root, target, path, countVisit)) throw new TreeError('NOT_FOUND', { field });
      return path.map(toRef);
    };
    const pathA = pathTo(aTarget, 'a');
    const pathB = pathTo(bTarget, 'b');
    let common = 1;
    while (common < Math.min(pathA.length, pathB.length) && pathA[common].id === pathB[common].id) common++;

    const ancestor = pathA[common - 1];
    const upSteps = pathA.length - common;
    const downSteps = pathB.length - common;
    const distance = upSteps + downSteps;
    const kind = distance === 0 ? 'same' : upSteps === 0 ? 'ancestor' : downSteps === 0 ? 'descendant' : 'shared';
    const route = [...pathA.slice(common - 1).reverse(), ...pathB.slice(common)];
    return { a: pathA.at(-1), b: pathB.at(-1), ancestor, route, pathA, pathB,
      upSteps, downSteps, distance, kind, visitedCount, totalNodes: this.countNodes() };
  }

  /**
   * Enumerates all root-to-leaf paths with backtracking DFS. O(N + P) time
   * and O(H) working space plus O(P) for the returned paths.
   * @returns {Ref[][]} Independent path arrays in leaf visitation order.
   */
  getAllPaths() {
    const paths = [];
    const path = [];

    const visit = (node) => {
      path.push(toRef(node));
      if (this.isLeaf(node)) paths.push([...path]);
      for (const child of node.children) visit(child);
      path.pop();
    };

    visit(this.root);
    return paths;
  }

  /**
   * Counts nodes recursively in the selected subtree. O(N) time and O(H) space.
   * @param {TreeNode} [node=this.root] Subtree root.
   * @returns {number} Node count including the subtree root.
   */
  countNodes(node = this.root) {
    let count = 1;
    for (const child of node.children) count += this.countNodes(child);
    return count;
  }

  /**
   * Checks whether a node has any children. O(1) time and space.
   * @param {TreeNode} node Node to inspect.
   * @returns {boolean} Whether the node is a leaf.
   */
  isLeaf(node) {
    return node.children.length === 0;
  }

  /**
   * Validates an addition in the specified order without mutating the tree.
   * O(N) time and O(H) space.
   * @param {string} name New character name.
   * @param {string} parentName Existing parent name.
   * @returns {AddPlan} Clean name, normalized name and resolved parent.
   */
  planAdd(name, parentName) {
    const displayName = cleanName(name);
    if (!displayName) throw new TreeError('NAME_REQUIRED');
    if (!isValidName(displayName)) throw new TreeError('INVALID_NAME');
    const parentTarget = normalizeName(parentName);
    if (!parentTarget) throw new TreeError('PARENT_REQUIRED');

    const normalizedName = normalizeName(displayName);
    if (this.#dfs(this.root, normalizedName)) throw new TreeError('DUPLICATE_NAME');
    const parent = this.#dfs(this.root, parentTarget);
    if (!parent) throw new TreeError('NOT_FOUND');

    return { name: displayName, normalizedName, parent };
  }

  /**
   * Appends a node using a validated plan. O(1) amortized time and O(1) space.
   * @param {AddPlan} plan Plan from the current tree.
   * @param {number} id Fresh ID assigned in insertion order by the caller.
   * @returns {TreeNode} The new node.
   */
  applyAdd(plan, id) {
    const node = new TreeNode(id, plan.name);
    plan.parent.children.push(node);
    return node;
  }

  /**
   * Validates and adds a character in one call. O(N) time and O(H) space.
   * @param {string} name New character name.
   * @param {string} parentName Existing parent name.
   * @param {number} id Fresh ID assigned in insertion order by the caller.
   * @returns {TreeNode} The new node.
   */
  addNode(name, parentName, id) {
    return this.applyAdd(this.planAdd(name, parentName), id);
  }

  /**
   * Finds the target and its parent through backtracking, then checks deletion
   * eligibility without mutating the tree. O(N) time and O(H) space.
   * @param {string} name Character to delete.
   * @returns {DeletePlan} Target leaf and its parent.
   */
  planDelete(name) {
    const target = requiredTarget(name);
    const path = [];
    if (!this.#pathTo(this.root, target, path)) throw new TreeError('NOT_FOUND');

    const node = path.at(-1);
    const parent = path.at(-2);
    if (!parent) throw new TreeError('ROOT_PROTECTED');
    if (!this.isLeaf(node)) throw new TreeError('HAS_CHILDREN');
    if (this.countNodes() - 1 < MIN_NODES) throw new TreeError('MIN_NODES');
    return { node, parent };
  }

  /**
   * Removes the planned node by identity. O(C) time and O(1) extra space.
   * @param {DeletePlan} plan Plan from the current tree.
   * @returns {Ref} The removed character's ID and name.
   * @throws {Error} If the planned node is missing from the parent's children.
   */
  applyDelete({ node, parent }) {
    const index = parent.children.indexOf(node);
    if (index === -1) throw new Error('The planned node is no longer a child of its parent.');
    parent.children.splice(index, 1);
    return toRef(node);
  }

  /**
   * Validates and deletes a leaf in one call. O(N) time and O(H) space.
   * @param {string} name Character to delete.
   * @returns {Ref} The removed character's ID and name.
   */
  deleteNode(name) {
    return this.applyDelete(this.planDelete(name));
  }

  /**
   * Reports deletion eligibility without changing the tree. O(N) time and
   * O(H) space.
   * @param {string} name Character to check.
   * @returns {{ allowed: boolean, code?: string, message?: string }} Eligibility or the validation error.
   */
  checkDelete(name) {
    try {
      this.planDelete(name);
      return { allowed: true };
    } catch (error) {
      if (!(error instanceof TreeError)) throw error;
      return { allowed: false, code: error.code, message: error.message };
    }
  }

  /**
   * Validates a rename without mutating the tree. O(N) time and O(H) space.
   * @param {string} name Current character name.
   * @param {string} newName Requested display name.
   * @returns {RenamePlan} Target node, validated new names and root status.
   */
  planRename(name, newName) {
    const node = this.#dfs(this.root, requiredTarget(name));
    if (!node) throw new TreeError('NOT_FOUND');

    const displayName = cleanName(newName);
    if (!displayName) throw new TreeError('NAME_REQUIRED');
    if (!isValidName(displayName)) throw new TreeError('INVALID_NAME');
    const normalizedName = normalizeName(displayName);
    if (normalizedName !== node.normalizedName && this.#dfs(this.root, normalizedName)) {
      throw new TreeError('DUPLICATE_NAME');
    }

    return { node, name: displayName, normalizedName, isRoot: node === this.root };
  }

  /**
   * Applies a validated rename in place. O(1) time and space.
   * @param {RenamePlan} plan Plan from the current tree.
   * @returns {Ref} The node's ID and updated display name.
   */
  applyRename({ node, name, normalizedName }) {
    node.name = name;
    node.normalizedName = normalizedName;
    return toRef(node);
  }

  /**
   * Recursively serializes the selected subtree. O(N) time and space,
   * including the returned structure.
   * @param {TreeNode} [node=this.root] Subtree root.
   * @returns {SerializedNode} Node data and its serialized descendants.
   */
  toJSON(node = this.root) {
    return { ...toRef(node), children: node.children.map((child) => this.toJSON(child)) };
  }
}
