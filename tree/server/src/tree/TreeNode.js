import { cleanName, normalizeName } from './normalize.js';

export class TreeNode {
  /**
   * Creates a node with an empty child list. O(S) time and space for a name of length S.
   * @param {number} id Unique integer ID within the tree.
   * @param {string} name Display name.
   */
  constructor(id, name) {
    this.id = id;
    this.name = cleanName(name);
    this.normalizedName = normalizeName(name);
    this.children = [];
  }
}
