import { Router } from 'express';
import bcrypt from 'bcrypt';
import { stacks, change } from '../services/stackStore.js';
import { findAll, removeById, updateById } from '../services/stackOps.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { saveCover } from '../services/covers.js';

export const adminRouter = Router();

const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const text = (value) => String(value ?? '').trim();

function requireText(body, field, max, label) {
  const value = text(body[field]);
  if (!value) throw bad(`${label} is required`);
  if (value.length > max) throw bad(`${label} must be ${max} characters or less`);
  return value;
}

function requireId(stackName, value, label) {
  const id = Number(value);
  if (!findAll(stacks[stackName], (x) => x.id === id).length) throw bad(`Choose a ${label}`);
  return id;
}

// Each kind: how to read a form body into item fields, and how to show an item to the client.
// `partial` (edit) only checks the fields that were sent.
const nameKind = (label) => ({
  fields: (body) => ({ name: requireText(body, 'name', 50, label) }),
});

const KINDS = {
  comics: {
    fields(body, partial) {
      const out = {};
      const has = (f) => !partial || body[f] !== undefined;
      if (has('title')) out.title = requireText(body, 'title', 150, 'Title');
      if (has('author')) out.author = requireText(body, 'author', 100, 'Author');
      if (has('publisher')) out.publisher = requireText(body, 'publisher', 100, 'Publisher');
      if (has('genre_id')) out.genre_id = requireId('genres', body.genre_id, 'genre');
      if (has('category_id')) out.category_id = requireId('categories', body.category_id, 'category');
      if (has('release_year')) {
        const year = Number(body.release_year);
        const max = new Date().getFullYear();
        if (!Number.isInteger(year) || year < 1900 || year > max) throw bad(`Release year must be 1900 to ${max}`);
        out.release_year = year;
      }
      if (has('description')) out.description = text(body.description) || null;
      if (has('story')) out.story = text(body.story) || null;
      if (has('characters')) {
        const list = Array.isArray(body.characters) ? body.characters : [];
        out.characters = JSON.stringify(list.slice(0, 20).map(([name, role]) => ({ name: String(name).slice(0, 100), role: String(role).slice(0, 300) })));
      }
      // Optional: a new file replaces the cover; no file keeps the old one.
      if (body.cover) out.cover_image = saveCover(body.cover);
      return out;
    },
  },
  genres: nameKind('Name'),
  categories: nameKind('Name'),
  admins: {
    fields: (body) => ({
      username: requireText(body, 'username', 50, 'Username'),
      password: requireText(body, 'password', 200, 'Password'),
      role: 'admin', // accounts made here manage the catalog; readers sign themselves up
    }),
    show: ({ password_hash, ...rest }) => rest,
    noEdit: true,
  },
};

const show = (kind, item) => (KINDS[kind].show ? KINDS[kind].show(item) : item);

// Removing yourself or the last admin is blocked (T-13).
function guardAdminRemoval(req, id) {
  if (id === req.session.adminId) throw bad("You can't remove your own account", 409);
  const admins = findAll(stacks.admins, (a) => a.role === 'admin');
  const target = findAll(stacks.admins, (a) => a.id === id)[0];
  if (target?.role === 'admin' && admins.length <= 1) throw bad("You can't remove the last admin", 409);
}

// --- Login / logout (no session needed) ---

adminRouter.post('/login', async (req, res) => {
  const username = text(req.body?.username);
  const [admin] = findAll(stacks.admins, (a) => a.username === username);
  const ok = admin && admin.role === 'admin' && (await bcrypt.compare(String(req.body?.password ?? ''), admin.password_hash));
  if (!ok) return res.status(401).json({ error: 'Wrong username or password' });
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: 'Something went wrong' });
    req.session.adminId = admin.id;
    res.json(show('admins', admin));
  });
});

adminRouter.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// --- Everything below needs a session ---

adminRouter.use(requireAdmin);

adminRouter.get('/me', (req, res) => {
  const [me] = findAll(stacks.admins, (a) => a.id === req.session.adminId);
  res.json(show('admins', me));
});

// Bulk import: rows of comics, each with genre/category by name (made if new). Valid rows are
// pushed in order; bad rows and repeated titles are reported back instead of stopping the import.
const MAX_IMPORT = 500;
const nameId = (stackName, kind, name) => {
  const wanted = text(name);
  if (!wanted) throw bad(`${kind} is required`);
  const found = findAll(stacks[stackName], (x) => x.name.toLowerCase() === wanted.toLowerCase())[0];
  if (found) return found.id;
  const item = KINDS[stackName].fields({ name: wanted });
  change(stackName, (stack) => stack.push(item));
  return item.id ?? findAll(stacks[stackName], (x) => x.name === wanted)[0].id;
};

adminRouter.post('/import', (req, res) => {
  const rows = req.body?.comics;
  if (!Array.isArray(rows) || !rows.length) throw bad('Nothing to import');
  if (rows.length > MAX_IMPORT) throw bad(`Import up to ${MAX_IMPORT} comics at a time`);
  const errors = [];
  let imported = 0;
  rows.forEach((row, i) => {
    try {
      const body = {
        ...row,
        genre_id: nameId('genres', 'Genre', row.genre),
        category_id: nameId('categories', 'Category', row.category),
      };
      delete body.cover; // covers are uploaded one by one, never through an import
      const fields = KINDS.comics.fields(body, false);
      if (findAll(stacks.comics, (c) => c.title.toLowerCase() === fields.title.toLowerCase()).length) {
        throw bad('A comic with this title already exists');
      }
      change('comics', (stack) => stack.push({ ...fields }));
      imported += 1;
    } catch (err) {
      errors.push({ row: i + 1, error: err.message });
    }
  });
  res.json({ imported, skipped: errors.length, errors: errors.slice(0, 20) });
});

// Resolve :kind or 404.
adminRouter.param('kind', (req, res, next, kind) => {
  if (!Object.hasOwn(KINDS, kind)) return res.status(404).json({ error: 'Not found' });
  next();
});

adminRouter.get('/:kind', (req, res) => {
  res.json(findAll(stacks[req.params.kind]).map((x) => show(req.params.kind, x)));
});

// Push.
adminRouter.post('/:kind', async (req, res) => {
  const { kind } = req.params;
  const fields = KINDS[kind].fields(req.body ?? {}, false);
  if (kind === 'admins') {
    fields.password_hash = await bcrypt.hash(fields.password, 10);
    delete fields.password;
  }
  const dup = kind === 'comics' &&
    findAll(stacks.comics, (c) => c.title.toLowerCase() === fields.title.toLowerCase()).length > 0;
  const item = { ...fields };
  change(kind, (stack) => stack.push(item));
  res.status(201).json({
    item: show(kind, item),
    ...(dup && { warning: 'A comic with this title already exists' }),
  });
});

// Pop the top.
adminRouter.delete('/:kind/top', (req, res) => {
  const { kind } = req.params;
  if (kind === 'admins' && !stacks.admins.isEmpty()) guardAdminRemoval(req, stacks.admins.peek().id);
  const item = change(kind, (stack) => stack.pop());
  res.json({ item: show(kind, item) });
});

// Temp-stack remove.
adminRouter.delete('/:kind/:id', (req, res) => {
  const { kind } = req.params;
  const id = Number(req.params.id);
  if (!findAll(stacks[kind], (x) => x.id === id).length) throw bad('Not found', 404);
  if (kind === 'admins') guardAdminRemoval(req, id);
  const { removed, steps } = change(kind, (stack) => removeById(stack, id));
  res.json({ item: show(kind, removed), steps: steps.map(({ op, text }) => ({ op, text })) });
});

// Temp-stack edit (not for admins).
adminRouter.put('/:kind/:id', (req, res) => {
  const { kind } = req.params;
  if (KINDS[kind].noEdit) throw bad('Admins cannot be edited', 405);
  const id = Number(req.params.id);
  if (!findAll(stacks[kind], (x) => x.id === id).length) throw bad('Not found', 404);
  const fields = KINDS[kind].fields(req.body ?? {}, true);
  const { updated, steps } = change(kind, (stack) => updateById(stack, id, fields));
  res.json({ item: show(kind, updated), steps: steps.map(({ op, text }) => ({ op, text })) });
});
