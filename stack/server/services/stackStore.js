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
  ['Akira', 'Katsuhiro Otomo', 'Kodansha', 'Action', 'Manga', 1982,
    "In neo-Tokyo, rebuilt after a psychic explosion that started World War III, biker gang leader Shotaro Kaneda watches his best friend Tetsuo fall into the hands of a secret military project. As Tetsuo's awakening power grows beyond control, the city is pulled toward the return of Akira \u2014 and a second catastrophe.",
    'In Neo-Tokyo, a biker gang leader gains destructive psychic powers, and his best friend must stop the city from tearing itself apart.'],
  ['Watchmen', 'Alan Moore', 'DC Comics', 'Drama', 'Graphic Novel', 1986,
    "It is 1985, and masked vigilantes are outlawed. When one of their own is murdered, Rorschach, Nite Owl, Silk Spectre, Ozymandias and Doctor Manhattan are drawn back together, uncovering a plot that rewrites the costumed hero's place in the world \u2014 and asks who watches the watchmen.",
    'Retired masked heroes investigate the murder of one of their own and uncover a conspiracy that rewrites what heroism means.'],
  ['Berserk', 'Kentaro Miura', 'Hakusensha', 'Fantasy', 'Manga', 1989,
    "In a medieval Europe-inspired dark fantasy world, the mercenary Guts fights beside the Band of the Hawk and its charismatic leader Griffith. After Griffith's betrayal and a ritual that costs Guts everything, he wanders the land hunting the demonic Apostles, marked for sacrifice and driven by revenge.",
    'A lone mercenary with a giant sword fights his way through a dark medieval world haunted by the betrayal of his closest friend.'],
  ['Ultimate Spider-Man', 'Brian Michael Bendis', 'Marvel Comics', 'Action', 'American Comics', 2000,
    "Peter Parker is bitten by a genetically engineered spider in a reimagined, modern Marvel universe. A teenager first, a hero second, he stumbles through school, friendship and New York crime under the mentorship of a young Tony Stark \u2014 the ultimate take on Spider-Man's origin.",
    'A modern retelling of Peter Parker’s origin: a teenager juggles school, family and a fresh set of powers in a reimagined Marvel universe.'],
  ['One Piece', 'Eiichiro Oda', 'Shueisha', 'Adventure', 'Manga', 1997,
    "Monkey D. Luffy, a boy whose body gained the properties of rubber after eating a Devil Fruit, sails the Grand Line with his crew, the Straw Hat Pirates. His goal: find the legendary treasure known as the One Piece and become the next King of the Pirates.",
    'A rubber-bodied pirate captain and his growing crew sail the Grand Line hunting the legendary treasure that will crown him king of the pirates.'],
  ['The Spirit', 'Will Eisner', 'Quality Comics', 'Drama', 'American Comics', 1940,
    "Detective Denny Colt is presumed dead, and returns secretly as The Spirit \u2014 a masked crimefighter protecting Central City from a gallery of eccentric villains. Working from a cemetery hideout and guided by wit rather than superpowers, he became one of the most influential characters in American comics.",
    'A presumed-dead detective returns as a masked vigilante, fighting crime in Central City with wit rather than superpowers.'],
  ['Saga', 'Brian K. Vaughan', 'Image Comics', 'Fantasy', 'American Comics', 2012,
    "Alana, from the planet Landfall, and Marko, from its warring moon Wreath, fall in love and have a daughter, Hazel. Hunted by both sides of a galaxy-wide war \u2014 and by bounty hunters, royalty and ghosts \u2014 the family survives the margins of an endless conflict, narrated by Hazel herself.",
    'Two soldiers from warring races fall in love, have a child, and flee across a wild science-fantasy galaxy with bounty hunters on their heels.'],
  ['Lore Olympus', 'Rachel Smythe', 'Webtoon', 'Romance', 'Webtoon', 2018,
    "Persephone, the young goddess of spring, arrives in the modernized city of Olympus and catches the eye of Hades, the wealthy king of the Underworld. Their slow-burn romance unfolds across gossip, mortal fads and the wounds the Greek gods carry from their own families.",
    'A modern retelling of Greek myth: Hades, the lonely king of the underworld, and Persephone, a naive spring goddess, find unexpected love.'],
  ['Solo Leveling', 'Chugong', 'D&C Media', 'Action', 'Manhwa', 2018,
    "Sung Jinwoo is the world's weakest hunter \u2014 until a double dungeon nearly kills him and awakens a mysterious System only he can see. One level, one quest at a time, he grows into a power no ranking can explain, raising an army of shadows.",
    'The world’s weakest hunter awakens a mysterious system that lets him grow stronger with every dungeon he clears, alone.'],
  ['Spy x Family', 'Tatsuya Endo', 'Shueisha', 'Comedy', 'Manga', 2019,
    "The master spy known as Twilight must \"build a family\" to infiltrate an elite school. His adopted daughter, Anya, can read minds; his new wife, Yor, is a secret assassin. None of them knows the others' truth \u2014 and the world's fate rests on their pretend family.",
    'A master spy builds a fake family to complete his mission, unaware his wife is an assassin and his daughter can read minds.'],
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
    seed('comics', COMICS.map(([title, author, publisher, genre, category, release_year, story, description]) => ({
      title, author, publisher, release_year, description, story,
      genre_id: idByName('genres', genre) ?? stacks.genres.peek().id,
      category_id: idByName('categories', category) ?? stacks.categories.peek().id,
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
