import { buildStack } from './stackOps.js';

// The only tables that hold stacks, and the columns we write (besides id and stack_position).
// Table names in SQL always come from this list, never from user input.
const TABLES = {
  comics: ['title', 'author', 'publisher', 'genre_id', 'category_id', 'release_year', 'description', 'story', 'characters', 'cover_image'],
  genres: ['name'],
  categories: ['name'],
  admins: ['username', 'password_hash', 'role'],
};

function columnsOf(table) {
  if (!Object.hasOwn(TABLES, table)) throw new Error(`Unknown table: ${table}`);
  return TABLES[table];
}

// Rows bottom first → pushed in order → the exact stack that was saved.
export function loadStack(db, table) {
  columnsOf(table);
  const rows = db.prepare(`SELECT * FROM ${table} ORDER BY stack_position ASC`).all();
  return buildStack(rows.map((row) => {
    // characters is stored as a JSON string; hand it back as an array.
    if (typeof row.characters === 'string') {
      try { row.characters = JSON.parse(row.characters); } catch { row.characters = []; }
    }
    return { ...row };
  }));
}

// Write the whole stack in one transaction: bottom = 1 … top = size.
// New items get their id only after COMMIT, so a failed save changes no item.
export function saveStack(db, table, stack) {
  const cols = columnsOf(table);
  const bottomFirst = stack.toArray().reverse();
  const keep = new Set(bottomFirst.filter((item) => item.id != null).map((item) => item.id));

  const insert = db.prepare(
    `INSERT INTO ${table} (${cols.join(', ')}, stack_position) VALUES (${cols.map(() => '?').join(', ')}, ?)`,
  );
  const update = db.prepare(
    `UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')}, stack_position = ? WHERE id = ?`,
  );
  const remove = db.prepare(`DELETE FROM ${table} WHERE id = ?`);
  const values = (item) => cols.map((c) => (c === 'characters' && Array.isArray(item.characters) ? JSON.stringify(item.characters) : item[c] ?? null));

  const newIds = [];
  db.exec('BEGIN');
  try {
    // Delete first, so a re-added name doesn't clash with the row it replaces.
    for (const { id } of db.prepare(`SELECT id FROM ${table}`).all()) {
      if (!keep.has(id)) remove.run(id);
    }
    bottomFirst.forEach((item, i) => {
      const position = i + 1;
      if (item.id == null) newIds.push([item, insert.run(...values(item), position).lastInsertRowid]);
      else update.run(...values(item), position, item.id);
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  for (const [item, id] of newIds) item.id = Number(id);
}
