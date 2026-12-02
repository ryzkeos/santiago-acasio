import { loadGroupIds, loadNodeRows, loadProfile } from '../db/seed.js';
import { AppError } from '../errors.js';
import { CharacterTree } from '../tree/CharacterTree.js';
import { MIN_NODES, TreeError } from '../tree/messages.js';

const PROFILE_FIELDS = [
  ['relationship', 'relationship', 60],
  ['firstAppearance', 'first_appearance', 60],
  ['bio', 'bio', 280],
];

function toRef({ id, name }) {
  return { id, name };
}

function isRootNameConflict(error) {
  return error.code === 'SQLITE_CONSTRAINT_UNIQUE' && error.message === 'UNIQUE constraint failed: nodes.normalized_name';
}

export function cleanText(value) {
  if (value == null) return null;
  if (typeof value !== 'string') throw new AppError('INVALID_PROFILE');
  return value.trim() || null;
}

export function cleanProfile(body) {
  const profile = {};
  for (const [key, , limit] of PROFILE_FIELDS) {
    if (body[key] === undefined) continue;
    const value = cleanText(body[key]);
    if (value !== null && value.length > limit) throw new AppError('INVALID_PROFILE');
    profile[key] = value;
  }
  return profile;
}

export class TreeService {
  constructor(db) {
    this.db = db;
    this.trees = new Map();
    this.unavailable = new Set();
    this.insertGroup = db.prepare('INSERT INTO groups (created_by, created_at) VALUES (?, ?)');
    this.savedRootName = db.prepare('SELECT 1 FROM nodes WHERE parent_id IS NULL AND normalized_name = ?');
    this.insertNode = db.prepare(`
      INSERT INTO nodes (
        group_id, name, normalized_name, parent_id, relationship, first_appearance, bio,
        created_by, updated_by, updated_at
      ) VALUES (
        @groupId, @name, @normalizedName, @parentId, @relationship, @firstAppearance, @bio,
        @userId, @userId, @updatedAt
      )
    `);
    this.countSavedNodes = db.prepare('SELECT COUNT(*) FROM nodes WHERE group_id = ?').pluck();
    this.deleteSavedLeaf = db.prepare(`
      DELETE FROM nodes WHERE id = ? AND group_id = ?
        AND NOT EXISTS (SELECT 1 FROM nodes WHERE parent_id = ?)
    `);
    this.insertProposal = db.prepare(`
      INSERT INTO proposals (group_id, name, parent_name, relationship, first_appearance, bio, created_by, created_at)
      VALUES (@groupId, @name, @parentName, @relationship, @firstAppearance, @bio, @userId, @now)
    `);
    this.pendingProposals = db.prepare(`
      SELECT p.id, p.name, p.parent_name AS parentName, p.relationship, p.first_appearance AS firstAppearance,
             p.bio, u.username AS proposedBy
      FROM proposals p LEFT JOIN users u ON u.id = p.created_by
      WHERE p.group_id = ? AND p.status = 'pending' ORDER BY p.id
    `);
    this.findProposal = db.prepare("SELECT * FROM proposals WHERE id = ? AND group_id = ? AND status = 'pending'");
    this.closeProposal = db.prepare('UPDATE proposals SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?');
    this.loadAll();
  }

  loadAll() {
    this.trees.clear();
    this.unavailable.clear();
    for (const id of loadGroupIds(this.db)) this.reloadGroup(id);
  }

  reloadGroup(groupId) {
    const id = Number(groupId);
    try {
      this.trees.set(id, CharacterTree.fromRows(loadNodeRows(this.db, id)));
      this.unavailable.delete(id);
    } catch (error) {
      if (!(error instanceof TreeError) || error.code !== 'INVALID_TREE') throw error;
      this.#markUnavailable(id, error.detail);
    }
  }

  #markUnavailable(id, detail) {
    this.trees.delete(id);
    this.unavailable.add(id);
    console.error(`Could not load group ${id}:`, detail);
  }

  #tree(groupId) {
    const id = Number(groupId);
    if (this.unavailable.has(id)) throw new AppError('TREE_UNAVAILABLE');
    const tree = this.trees.get(id);
    if (!tree) throw new AppError('GROUP_NOT_FOUND');
    return tree;
  }

  #groupNameTaken(normalizedName, exceptId) {
    for (const [id, tree] of this.trees) {
      if (id !== exceptId && tree.root.normalizedName === normalizedName) return true;
    }
    return false;
  }

  listGroups() {
    return Array.from(this.trees, ([id, tree]) => ({ id, name: tree.name, totalNodes: tree.countNodes() }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  getState(groupId) {
    return this.#state(Number(groupId), this.#tree(groupId));
  }

  #state(id, tree) {
    return {
      group: { id, name: tree.name },
      tree: tree.toJSON(),
      totalNodes: tree.countNodes(),
      minNodes: MIN_NODES,
      paths: tree.getAllPaths(),
    };
  }

  search(groupId, name) {
    const tree = this.#tree(groupId);
    const { node, visitOrder } = tree.search(name);
    return {
      found: Boolean(node),
      node: node ? toRef(node) : null,
      path: node ? tree.findPath(name).path : null,
      visitOrder,
      visitedCount: visitOrder.length,
      totalNodes: tree.countNodes(),
      isRoot: node ? node === tree.root : null,
      isLeaf: node ? tree.isLeaf(node) : null,
      children: node ? node.children.map(toRef) : [],
      profile: node ? loadProfile(this.db, node.id) : null,
      canDelete: node ? tree.checkDelete(name) : null,
    };
  }

  findPath(groupId, name) {
    const tree = this.#tree(groupId);
    const { path, visitOrder } = tree.findPath(name);
    if (!path) throw new TreeError('NOT_FOUND');
    return { path, visitOrder, visitedCount: visitOrder.length, totalNodes: tree.countNodes() };
  }

  suggest(groupId, query) {
    return this.#tree(groupId).suggest(query);
  }

  relate(groupId, a, b) {
    return this.#tree(groupId).relate(a, b);
  }

  createGroup(body, user) {
    try {
      const { id, tree, state } = this.db.transaction(() => {
        const temporary = CharacterTree.buildGroup(body.name, body.characters ?? [], {
          isGroupNameTaken: (name) => Boolean(this.savedRootName.get(name)),
        });
        const now = Date.now();
        const { lastInsertRowid: id } = this.insertGroup.run(user.id, now);
        const insert = (node, parentId) => {
          const { lastInsertRowid } = this.insertNode.run({
            groupId: id, name: node.name, normalizedName: node.normalizedName, parentId,
            relationship: null, firstAppearance: null, bio: null, userId: user.id, updatedAt: now,
          });
          for (const child of node.children) insert(child, lastInsertRowid);
        };
        insert(temporary.root, null);
        // Validate the real IDs while a failure can still roll back every insert.
        const tree = CharacterTree.fromRows(loadNodeRows(this.db, id));
        return { id, tree, state: this.#state(id, tree) };
      }).immediate();
      this.trees.set(id, tree);
      return state;
    } catch (error) {
      if (isRootNameConflict(error)) throw new AppError('GROUP_NAME_TAKEN');
      throw error;
    }
  }

  #mutate(groupId, persist, apply) {
    try {
      const saved = this.db.transaction(persist).immediate();
      return { ...apply(saved), ...this.getState(groupId) };
    } catch (error) {
      try {
        this.reloadGroup(groupId);
      } catch (reloadError) {
        this.#markUnavailable(groupId, reloadError);
      }
      // The root index also covers groups whose trees could not be loaded.
      if (isRootNameConflict(error)) {
        throw new AppError('GROUP_NAME_TAKEN');
      }
      throw error;
    }
  }

  addNode(groupId, body, user) {
    const id = Number(groupId);
    const tree = this.#tree(id);
    const plan = tree.planAdd(body.name, body.parentName);
    const { relationship = null, firstAppearance = null, bio = null } = cleanProfile(body);

    return this.#mutate(id, () => this.insertNode.run({
      groupId: id, name: plan.name, normalizedName: plan.normalizedName, parentId: plan.parent.id,
      relationship, firstAppearance, bio, userId: user.id, updatedAt: Date.now(),
    }), ({ lastInsertRowid }) => {
      const node = tree.applyAdd(plan, lastInsertRowid);
      return { node: toRef(node), path: tree.findPath(node.name).path };
    });
  }

  propose(groupId, body, user) {
    const id = Number(groupId);
    const plan = this.#tree(id).planAdd(body.name, body.parentName);
    const { relationship = null, firstAppearance = null, bio = null } = cleanProfile(body);
    this.insertProposal.run({
      groupId: id, name: plan.name, parentName: plan.parent.name, relationship, firstAppearance, bio,
      userId: user.id, now: Date.now(),
    });
    return { pending: true, node: { name: plan.name } };
  }

  listProposals(groupId) {
    this.#tree(groupId);
    return this.pendingProposals.all(Number(groupId));
  }

  #proposal(groupId, proposalId) {
    const proposal = this.findProposal.get(Number(proposalId), Number(groupId));
    if (!proposal) throw new AppError('PROPOSAL_NOT_FOUND');
    return proposal;
  }

  approveProposal(groupId, proposalId, admin) {
    const p = this.#proposal(groupId, proposalId);
    const result = this.addNode(groupId, {
      name: p.name, parentName: p.parent_name, relationship: p.relationship, firstAppearance: p.first_appearance, bio: p.bio,
    }, { id: p.created_by ?? admin.id });
    this.closeProposal.run('approved', admin.id, Date.now(), p.id);
    return { ...result, proposals: this.pendingProposals.all(Number(groupId)) };
  }

  rejectProposal(groupId, proposalId, admin) {
    const p = this.#proposal(groupId, proposalId);
    this.closeProposal.run('rejected', admin.id, Date.now(), p.id);
    return { proposals: this.pendingProposals.all(Number(groupId)) };
  }

  updateNode(groupId, name, body, user) {
    const id = Number(groupId);
    const tree = this.#tree(id);
    const plan = 'name' in body ? tree.planRename(name, body.name) : null;
    const node = plan ? plan.node : tree.search(name).node;
    if (!node) throw new TreeError('NOT_FOUND');
    if (plan?.isRoot && plan.normalizedName !== node.normalizedName && this.#groupNameTaken(plan.normalizedName, id)) {
      throw new AppError('GROUP_NAME_TAKEN');
    }

    const profile = cleanProfile(body);
    const fields = [];
    const values = [];
    const renaming = plan && plan.name !== node.name;
    if (renaming) {
      fields.push('name = ?', 'normalized_name = ?');
      values.push(plan.name, plan.normalizedName);
    }
    for (const [key, column] of PROFILE_FIELDS) {
      if (Object.hasOwn(profile, key)) {
        fields.push(`${column} = ?`);
        values.push(profile[key]);
      }
    }
    if (fields.length === 0) throw new AppError('BAD_REQUEST');

    return this.#mutate(id, () => {
      const update = this.db.prepare(`
        UPDATE nodes SET ${fields.join(', ')}, updated_by = ?, updated_at = ? WHERE id = ? AND group_id = ?
      `);
      const { changes } = update.run(...values, user.id, Date.now(), node.id, id);
      if (changes !== 1) throw new Error('The node to update is missing from the database.');
    }, () => {
      if (renaming) tree.applyRename(plan);
      return { node: toRef(node), profile: loadProfile(this.db, node.id), path: tree.findPath(node.name).path };
    });
  }

  deleteNode(groupId, name) {
    const id = Number(groupId);
    const tree = this.#tree(id);
    const plan = tree.planDelete(name);
    return this.#mutate(id, () => {
      if (this.countSavedNodes.get(id) - 1 < MIN_NODES) throw new TreeError('MIN_NODES');
      const { changes } = this.deleteSavedLeaf.run(plan.node.id, id, plan.node.id);
      if (changes !== 1) throw new Error('The node to delete is missing or has children in the database.');
    }, () => ({ deleted: tree.applyDelete(plan) }));
  }
}
