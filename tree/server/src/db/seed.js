import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { normalizeName } from '../tree/normalize.js';
import { openDatabase } from './database.js';
import { SEED_GROUPS, SEED_USERS } from './seedData.js';

const KEY_BYTES = 64;
const PASSWORD_HASH_PATTERN = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128})$/;

export function hashPassword(password) {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, KEY_BYTES);
  return ['scrypt', salt.toString('hex'), key.toString('hex')].join('$');
}

export function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const match = PASSWORD_HASH_PATTERN.exec(stored);
  if (!match) return false;

  const [, salt, expected] = match;
  const actual = scryptSync(password, Buffer.from(salt, 'hex'), KEY_BYTES);
  return timingSafeEqual(actual, Buffer.from(expected, 'hex'));
}

function insertSeedData(db) {
  const now = Date.now();
  const insertUser = db.prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)');
  const insertGroup = db.prepare('INSERT INTO groups (created_by, created_at) VALUES (?, ?)');
  const insertNode = db.prepare(`
    INSERT INTO nodes (
      group_id, name, normalized_name, parent_id, relationship, first_appearance, bio, created_by, updated_at
    ) VALUES (
      @groupId, @name, @normalizedName, @parentId, @relationship, @firstAppearance, @bio, @createdBy, @updatedAt
    )
  `);

  let demoId;
  for (const { username, password } of SEED_USERS) {
    const { lastInsertRowid } = insertUser.run(username, hashPassword(password), now);
    if (username === 'demo') demoId = lastInsertRowid;
  }

  for (const { nodes } of SEED_GROUPS) {
    const { lastInsertRowid: groupId } = insertGroup.run(demoId, now);
    const idsByName = new Map();
    for (const { name, parent, relationship, firstAppearance, bio } of nodes) {
      const parentId = parent === null ? null : idsByName.get(parent);
      if (parentId === undefined) throw new Error(`Missing seed parent ${parent} for ${name}.`);

      const { lastInsertRowid } = insertNode.run({
        groupId,
        name,
        normalizedName: normalizeName(name),
        parentId,
        relationship,
        firstAppearance,
        bio,
        createdBy: demoId,
        updatedAt: now,
      });
      idsByName.set(name, lastInsertRowid);
    }
  }
}

export function resetAndSeed(db) {
  db.transaction(() => {
    db.exec(`
      DELETE FROM sessions;
      DELETE FROM nodes;
      DELETE FROM groups;
      DELETE FROM users;
      DELETE FROM sqlite_sequence;
    `);
    insertSeedData(db);
  }).immediate();
}

export function seedIfEmpty(db) {
  return db.transaction(() => {
    const hasData = db.prepare(`
      SELECT EXISTS (SELECT 1 FROM nodes)
          OR EXISTS (SELECT 1 FROM groups)
          OR EXISTS (SELECT 1 FROM users)
          OR EXISTS (SELECT 1 FROM sessions)
    `).pluck().get();
    if (hasData) return false;

    insertSeedData(db);
    return true;
  }).immediate();
}

export function loadGroupIds(db) {
  return db.prepare('SELECT id FROM groups ORDER BY id').pluck().all();
}

export function loadNodeRows(db, groupId) {
  return db.prepare('SELECT id, name, parent_id FROM nodes WHERE group_id = ? ORDER BY id').all(groupId);
}

export function loadProfile(db, nodeId) {
  return db.prepare(`
    SELECT relationship, first_appearance AS firstAppearance, bio FROM nodes WHERE id = ?
  `).get(nodeId);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const db = openDatabase();
  try {
    resetAndSeed(db);
    const nodeCount = SEED_GROUPS.reduce((total, group) => total + group.nodes.length, 0);
    console.log(`Seeded ${SEED_GROUPS.length} groups (${nodeCount} nodes) and user demo into ${db.name}`);
  } finally {
    db.close();
  }
}
