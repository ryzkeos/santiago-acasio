import bcrypt from 'bcrypt';
import { loadStack, saveStack } from './persistence.js';
import { buildStack } from './stackOps.js';

// The four working stacks. Always read them as stacks[name]; a failed change replaces the object.
export const stacks = { comics: null, genres: null, categories: null, admins: null };
let db = null;

// Seed rows, bottom first.
const GENRES = ['Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Horror', 'Romance'];
const CATEGORIES = ['Manga', 'Manhwa', 'American Comics', 'Graphic Novel', 'Webtoon'];
const COMICS = [
  ['Akira', 'Katsuhiro Otomo', 'Kodansha', 'Action', 'Manga', 1982],
  ['Watchmen', 'Alan Moore', 'DC Comics', 'Drama', 'Graphic Novel', 1986],
  ['Berserk', 'Kentaro Miura', 'Hakusensha', 'Fantasy', 'Manga', 1989],
  ['Ultimate Spider-Man', 'Brian Michael Bendis', 'Marvel Comics', 'Action', 'American Comics', 2000],
  ['One Piece', 'Eiichiro Oda', 'Shueisha', 'Adventure', 'Manga', 1997],
  ['The Spirit', 'Will Eisner', 'Quality Comics', 'Drama', 'American Comics', 1940],
  ['Saga', 'Brian K. Vaughan', 'Image Comics', 'Fantasy', 'American Comics', 2012],
  ['Lore Olympus', 'Rachel Smythe', 'Webtoon', 'Romance', 'Webtoon', 2018],
  ['Solo Leveling', 'Chugong', 'D&C Media', 'Action', 'Manhwa', 2018],
  ['Spy x Family', 'Tatsuya Endo', 'Shueisha', 'Comedy', 'Manga', 2019],
];

// Seed covers live in server/uploads/seed/<slug>.jpg (not in git). A missing file shows the pastel block.
const seedCover = (title) => `/uploads/seed/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`;

function seed(name, items) {
  for (const item of items) stacks[name].push(item);
  saveStack(db, name, stacks[name]);
}

const idByName = (name, value) => stacks[name].toArray().find((x) => x.name === value)?.id;

// Load all four stacks; seed any table that is empty. seedAdmin = { username, password }.
export async function init(database, seedAdmin) {
  db = database;
  for (const name of Object.keys(stacks)) stacks[name] = loadStack(db, name);

  if (stacks.genres.isEmpty()) seed('genres', GENRES.map((n) => ({ name: n })));
  if (stacks.categories.isEmpty()) seed('categories', CATEGORIES.map((n) => ({ name: n })));
  if (stacks.comics.isEmpty()) {
    seed('comics', COMICS.map(([title, author, publisher, genre, category, release_year]) => ({
      title, author, publisher, release_year,
      genre_id: idByName('genres', genre) ?? stacks.genres.peek().id,
      category_id: idByName('categories', category) ?? stacks.categories.peek().id,
      description: null,
      cover_image: seedCover(title),
    })));
  }
  if (stacks.admins.isEmpty() && seedAdmin?.username && seedAdmin?.password) {
    const password_hash = await bcrypt.hash(seedAdmin.password, 10);
    seed('admins', [{ username: seedAdmin.username, password_hash }]);
  }
}

// Run fn on one stack, then save it. If anything fails, put the stack back as it was and rethrow.
// Returns whatever fn returns (e.g. { removed, steps } from removeById).
export function change(name, fn) {
  if (!Object.hasOwn(stacks, name)) throw new Error(`Unknown stack: ${name}`);
  const snapshot = stacks[name].toArray().map((item) => ({ ...item }));
  try {
    const result = fn(stacks[name]);
    saveStack(db, name, stacks[name]);
    return result;
  } catch (err) {
    stacks[name] = buildStack(snapshot.reverse());
    throw err;
  }
}
