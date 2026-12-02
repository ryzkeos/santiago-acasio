import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { adminApi, api } from '../../api/client.js';
import StackBadge from '../../components/StackBadge.jsx';
import StepList from '../../components/StepList.jsx';
import { input } from '../../components/inputStyles.js';

const button = 'h-10 rounded-[10px] px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40';

// Each kind's labels, form fields and how one row reads. Fields: [key, label, type].
const KINDS = {
  comics: {
    title: 'Comics', one: 'comic',
    fields: [
      ['title', 'Title', 'text'], ['author', 'Author', 'text'], ['publisher', 'Publisher', 'text'],
      ['release_year', 'Release Year', 'number'], ['genre_id', 'Genre', 'genres'],
      ['category_id', 'Category', 'categories'], ['cover', 'Cover image (JPG or PNG, max 2 MB)', 'file'],
      ['description', 'Description', 'textarea'], ['story', 'Full Summary', 'textarea'],
    ],
    label: (c) => c.title,
    sub: (c, names) => `${c.author} · ${names.genres.get(c.genre_id) ?? '?'} · ${names.categories.get(c.category_id) ?? '?'} · ${c.release_year}`,
  },
  genres: { title: 'Genres', one: 'genre', fields: [['name', 'Name', 'text']], label: (g) => g.name },
  categories: { title: 'Categories', one: 'category', fields: [['name', 'Name', 'text']], label: (g) => g.name },
  admins: {
    title: 'Admins', one: 'admin', noEdit: true,
    fields: [['username', 'Username', 'text'], ['password', 'Password', 'password']],
    label: (a) => a.username,
    sub: (a) => (a.role === 'admin' ? 'Admin' : 'Reader'),
  },
};

// Import files: JSON ([...] or { comics: [...] }) or CSV with a header row.
// Columns: title, author, publisher, genre, category, release_year, description, story.
const ALIASES = { year: 'release_year', 'release year': 'release_year', synopsis: 'description', summary: 'story' };

function parseCsv(textValue) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < textValue.length; i += 1) {
    const ch = textValue[i];
    if (quoted) {
      if (ch === '"' && textValue[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && textValue[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  const [head = [], ...body] = rows;
  const keys = head.map((h) => { const k = h.trim().toLowerCase(); return ALIASES[k] ?? k.replace(/\s+/g, '_'); });
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

function readImportFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Couldn't read that file."));
    reader.onload = () => {
      try {
        const raw = String(reader.result);
        if (file.name.toLowerCase().endsWith('.json')) {
          const data = JSON.parse(raw);
          resolve(Array.isArray(data) ? data : data.comics);
        } else resolve(parseCsv(raw));
      } catch {
        reject(new Error('That file is not valid JSON or CSV.'));
      }
    };
    reader.readAsText(file);
  });
}

const empty = (fields) => Object.fromEntries(fields.map(([key]) => [key, '']));

const MAX_COVER_BYTES = 2 * 1024 * 1024;

// Cover picker: checks type and size here, then hands the file on as a data URL (sent in the JSON body).
// Shows the new file, or the comic's current cover when editing.
function CoverInput({ value, current, onChange }) {
  const [error, setError] = useState('');
  const preview = value || current;

  const pick = (e) => {
    const file = e.target.files[0];
    setError('');
    if (!file) return onChange('');
    if (!['image/jpeg', 'image/png'].includes(file.type)) return setError('Choose a JPG or PNG image.');
    if (file.size > MAX_COVER_BYTES) return setError('That image is over 2 MB.');
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result);
    reader.readAsDataURL(file);
  };

  return (
    <div className="mt-1 flex items-center gap-3">
      {preview && <img src={preview} alt="Cover preview" className="h-16 w-11 shrink-0 rounded-[6px] object-cover" />}
      <div className="min-w-0 flex-1">
        <input
          type="file"
          accept="image/jpeg,image/png"
          onChange={pick}
          className="w-full text-sm font-normal file:mr-3 file:h-9 file:rounded-[8px] file:border-0 file:bg-bg file:px-3 file:font-bold file:text-text"
        />
        {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      </div>
    </div>
  );
}

function ItemForm({ config, options, initial, current, onSubmit, onCancel, submitLabel }) {
  const [values, setValues] = useState(initial);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit(values); }}
      className="mt-4 grid gap-3 rounded-[10px] bg-surface p-4 sm:grid-cols-2"
    >
      {config.fields.map(([key, label, type]) => (
        <label key={key} className={`text-sm font-bold ${type === 'textarea' ? 'sm:col-span-2' : ''}`}>
          {label}
          {type === 'genres' || type === 'categories' ? (
            <select className={`${input} mt-1`} value={values[key] ?? ''} onChange={set(key)} required>
              <option value="">Choose…</option>
              {options[type].map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          ) : type === 'file' ? (
            <CoverInput
              value={values[key]}
              current={current?.cover_image}
              onChange={(dataUrl) => setValues((v) => ({ ...v, [key]: dataUrl }))}
            />
          ) : type === 'textarea' ? (
            <textarea className={`${input} mt-1 h-24 py-2`} value={values[key] ?? ''} onChange={set(key)} />
          ) : (
            <input className={`${input} mt-1`} type={type} value={values[key] ?? ''} onChange={set(key)} required />
          )}
        </label>
      ))}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className={`${button} bg-accent text-bg`}>{submitLabel}</button>
        <button type="button" onClick={onCancel} className={`${button} bg-bg`}>Cancel</button>
      </div>
    </form>
  );
}

// One page for all four stacks (/admin/:kind): top-first table, Push, Pop top, Edit, Remove.
export default function ManageList() {
  const { kind } = useParams();
  const config = KINDS[kind];
  const { me } = useOutletContext();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [options, setOptions] = useState({ genres: [], categories: [] });
  const [form, setForm] = useState(null); // null | { mode: 'push' } | { mode: 'edit', item }
  const [message, setMessage] = useState(null); // { tone: 'ok' | 'warn' | 'error', text }
  const [steps, setSteps] = useState(null); // steps of the last temp-stack remove/edit (M6)

  const fail = (err) => {
    if (err.status === 401) return navigate('/login?role=admin', { replace: true });
    setMessage({ tone: 'error', text: err.message });
  };

  const load = () => adminApi.list(kind).then(setItems, fail);

  useEffect(() => {
    if (!config) return;
    setForm(null);
    setMessage(null);
    setSteps(null);
    setItems([]);
    load();
    if (kind === 'comics') {
      Promise.all([api.genres(), api.categories()]).then(([genres, categories]) => setOptions({ genres, categories }), fail);
    }
  }, [kind]);

  if (!config) return <Navigate to="/admin/comics" replace />;

  const names = {
    genres: new Map(options.genres.map((g) => [g.id, g.name])),
    categories: new Map(options.categories.map((c) => [c.id, c.name])),
  };

  // Run an API call, then reload the list and show what happened.
  const run = async (call, okText) => {
    try {
      const res = await call();
      setForm(null);
      setSteps(res.steps ?? null);
      setMessage(res.warning ? { tone: 'warn', text: `${okText} Warning: ${res.warning}.` } : { tone: 'ok', text: okText });
      await load();
    } catch (err) {
      fail(err);
    }
  };

  const push = (values) => run(() => adminApi.push(kind, values), `Pushed "${config.label(values)}" onto the top.`);
  const edit = (item) => (values) => run(() => adminApi.update(kind, item.id, values), `Updated "${config.label(values)}" in place.`);

  const importFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rows = await readImportFile(file);
      const res = await adminApi.importComics(rows);
      const detail = res.errors.slice(0, 3).map((x) => `row ${x.row}: ${x.error}`).join('; ');
      setForm(null);
      setSteps(null);
      setMessage({
        tone: res.skipped ? 'warn' : 'ok',
        text: `Imported ${res.imported} comic${res.imported === 1 ? '' : 's'}${res.skipped ? `, skipped ${res.skipped}${detail ? ` (${detail})` : ''}` : ''}.`,
      });
      await load();
      api.genres().then((genres) => setOptions((o) => ({ ...o, genres })), () => {});
      api.categories().then((categories) => setOptions((o) => ({ ...o, categories })), () => {});
    } catch (err) {
      fail(err);
    }
  };

  const pop = () => {
    const top = items[0];
    if (top && confirm(`Pop the top ${config.one}, "${config.label(top)}"?`)) {
      run(() => adminApi.pop(kind), `Popped "${config.label(top)}".`);
    }
  };

  const remove = (item) => {
    if (confirm(`Remove "${config.label(item)}"?`)) run(() => adminApi.remove(kind, item.id), `Removed "${config.label(item)}".`);
  };

  const editValues = (item) => Object.fromEntries(config.fields.map(([key]) => [key, item[key] ?? '']));
  const tone = { ok: 'bg-accent-soft', warn: 'bg-accent-soft font-bold', error: 'bg-surface text-danger' };

  return (
    <main className="py-6">
      <h1 className="text-[28px] font-extrabold tracking-[-1px]">{config.title}</h1>
      <p className="mt-1 text-sm text-muted">{items.length} in the stack, top first.</p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => { setForm({ mode: 'push' }); setMessage(null); }} className={`${button} bg-accent text-bg`}>
          Push {config.one}
        </button>
        <button type="button" onClick={pop} disabled={!items.length} className={`${button} bg-surface text-danger`}>
          Pop top
        </button>
        {kind === 'comics' && (
          <label className={`${button} flex cursor-pointer items-center bg-surface focus-within:outline-2 focus-within:outline-accent`}>
            Import CSV Or JSON
            <input type="file" accept=".csv,.json,text/csv,application/json" onChange={importFile} className="sr-only" />
          </label>
        )}
      </div>
      {kind === 'comics' && (
        <p className="mt-2 text-xs text-muted">
          Import columns: title, author, publisher, genre, category, release_year, description, story. New genres and categories are created.
        </p>
      )}

      {message && <p role="status" className={`mt-4 rounded-[10px] px-4 py-3 text-sm ${tone[message.tone]}`}>{message.text}</p>}

      {form && (
        <ItemForm
          key={form.mode === 'edit' ? form.item.id : 'push'}
          config={config}
          options={options}
          initial={form.mode === 'edit' ? editValues(form.item) : empty(config.fields)}
          current={form.mode === 'edit' ? form.item : null}
          onSubmit={form.mode === 'edit' ? edit(form.item) : push}
          onCancel={() => setForm(null)}
          submitLabel={form.mode === 'edit' ? 'Save' : 'Push'}
        />
      )}

      <div className={`mt-6 grid items-start gap-6 ${steps ? 'lg:grid-cols-[1fr_320px]' : ''}`}>
        <ol className="flex min-w-0 flex-col gap-2">
          {items.map((item, i) => (
            <li key={item.id} className="flex items-center gap-4 rounded-[10px] border border-border p-3">
              <StackBadge position={i + 1} className="shrink-0 bg-surface" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-bold">
                  {config.label(item)}
                  {kind === 'admins' && item.id === me.id && <span className="ml-2 text-xs font-bold text-muted">(you)</span>}
                </div>
                {config.sub && <div className="truncate text-[13px] text-muted">{config.sub(item, names)}</div>}
              </div>
              {!config.noEdit && (
                <button type="button" onClick={() => { setForm({ mode: 'edit', item }); setMessage(null); }} className={`${button} bg-surface`}>
                  Edit
                </button>
              )}
              <button type="button" onClick={() => remove(item)} className={`${button} bg-surface text-danger`}>
                Remove
              </button>
            </li>
          ))}
        </ol>
        {steps && <StepList steps={steps} onClose={() => setSteps(null)} />}
      </div>
    </main>
  );
}
