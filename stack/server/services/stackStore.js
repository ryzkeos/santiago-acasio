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
    'In Neo-Tokyo, a biker gang leader gains destructive psychic powers, and his best friend must stop the city from tearing itself apart.',
    [["Shotaro Kaneda", "Leader of the Capsules biker gang; fights to save his friend and the city."], ["Tetsuo Shima", "Kaneda\u2019s best friend whose awakened psychic power grows dangerously out of control."], ["Kei", "A member of the anti-government resistance who guides Kaneda into the truth about Akira."], [" Colonel Shikishima", "Head of the military project studying the espers and Akira."], ["Akira", "The original esper whose immense power destroyed old Tokyo; kept in cryogenic custody."], ["Kaori", "Tetsuo\u2019s gentle companion who stays beside him as his power consumes him."]]],
  ['Watchmen', 'Alan Moore', 'DC Comics', 'Drama', 'Graphic Novel', 1986,
    "It is 1985, and masked vigilantes are outlawed. When one of their own is murdered, Rorschach, Nite Owl, Silk Spectre, Ozymandias and Doctor Manhattan are drawn back together, uncovering a plot that rewrites the costumed hero's place in the world \u2014 and asks who watches the watchmen.",
    'Retired masked heroes investigate the murder of one of their own and uncover a conspiracy that rewrites what heroism means.',
    [["Rorschach", "An uncompromising masked vigilante investigating the murder of the Comedian."], ["Nite Owl (Dan Dreiberg)", "A retired tech-based hero who redisCOVERS his courage alongside Silk Spectre."], ["Silk Spectre (Laurie Juspeczyk)", "The second Silk Spectre, estranged from her heroic legacy and her mother."], ["Doctor Manhattan", "A godlike blue being transformed by a physics accident; detached from humanity."], ["Ozymandias (Adrian Veidt)", "The smartest man in the world, a retired hero turned philanthropist with a secret plan."], ["The Comedian (Edward Blake)", "A cynical, brutal government operative whose murder opens the story."]]],
  ['Berserk', 'Kentaro Miura', 'Hakusensha', 'Fantasy', 'Manga', 1989,
    "In a medieval Europe-inspired dark fantasy world, the mercenary Guts fights beside the Band of the Hawk and its charismatic leader Griffith. After Griffith's betrayal and a ritual that costs Guts everything, he wanders the land hunting the demonic Apostles, marked for sacrifice and driven by revenge.",
    'A lone mercenary with a giant sword fights his way through a dark medieval world haunted by the betrayal of his closest friend.',
    [["Guts", "The Black Swordsman, marked for sacrifice, swinging a massive sword on a path of revenge."], ["Griffith", "Charismatic leader of the Band of the Hawk whose ambition betrays everyone who follows him."], ["Casca", "The Band of the Hawk\u2019s fiercest commander, survivor of the Eclipse."], ["Puck", "An elf companion who tempers Guts\u2019s darkness with humor and healing dust."], ["Zodd", "An immortal Apostles-beast who spares only those who interest him in battle."], ["Judeau", "A knife-throwing Hawk with unspoken devotion to Casca."]]],
  ['Ultimate Spider-Man', 'Brian Michael Bendis', 'Marvel Comics', 'Action', 'American Comics', 2000,
    "Peter Parker is bitten by a genetically engineered spider in a reimagined, modern Marvel universe. A teenager first, a hero second, he stumbles through school, friendship and New York crime under the mentorship of a young Tony Stark \u2014 the ultimate take on Spider-Man's origin.",
    'A modern retelling of Peter Parker’s origin: a teenager juggles school, family and a fresh set of powers in a reimagined Marvel universe.',
    [["Peter Parker", "A Queens teenager bitten by a genetically engineered spider; this universe\u2019s Spider-Man."], ["Mary Jane Watson", "Peter\u2019s perceptive, steady girlfriend who learns his secret."], ["Aunt May", "Peter\u2019s modernized guardian, holding the household together."], ["Nick Fury", "The one-eyed director of S.H.I.E.L.D. who mentors and monitors Peter."], ["Norman Osborn", "The industrialist whose experiment created Spider-Man \u2014 and the Green Goblin."], ["Kong", "Peter\u2019s classmate who becomes an unlikely Spider-Man fan."]]],
  ['One Piece', 'Eiichiro Oda', 'Shueisha', 'Adventure', 'Manga', 1997,
    "Monkey D. Luffy, a boy whose body gained the properties of rubber after eating a Devil Fruit, sails the Grand Line with his crew, the Straw Hat Pirates. His goal: find the legendary treasure known as the One Piece and become the next King of the Pirates.",
    'A rubber-bodied pirate captain and his growing crew sail the Grand Line hunting the legendary treasure that will crown him king of the pirates.',
    [["Monkey D. Luffy", "The rubber-bodied captain chasing the One Piece and the title of King of the Pirates."], ["Roronoa Zoro", "The three-sword swordsman and first crewmate, aiming to be the world\u2019s best."], ["Nami", "A navigator and master thief charting the crew\u2019s course across the Grand Line."], ["Usopp", "The crew\u2019s sniper and storyteller, braver than he believes."], ["Sanji", "The chivalrous cook whose kicks never hit a lady."], ["Shanks", "The red-haired emperor who gave Luffy his straw hat and his dream."]]],
  ['The Spirit', 'Will Eisner', 'Quality Comics', 'Drama', 'American Comics', 1940,
    "Detective Denny Colt is presumed dead, and returns secretly as The Spirit \u2014 a masked crimefighter protecting Central City from a gallery of eccentric villains. Working from a cemetery hideout and guided by wit rather than superpowers, he became one of the most influential characters in American comics.",
    'A presumed-dead detective returns as a masked vigilante, fighting crime in Central City with wit rather than superpowers.',
    [["Denny Colt", "The detective presumed dead who returns as the Spirit, guarding Central City."], ["Commissioner Dolan", "The police commissioner who knows the Spirit\u2019s secret identity."], ["Ellen Dolan", "The commissioner\u2019s daughter, a resourceful pathologist in love with Denny."], ["Silken Floss", "A brilliant, dangerous foe often at the side of the Octopus."], ["The Octopus", "A faceless mastermind criminal \u2014 you only ever see his gloves."], ["Ebony White", "A sharp cab driver who aids the Spirit around the city."]]],
  ['Saga', 'Brian K. Vaughan', 'Image Comics', 'Fantasy', 'American Comics', 2012,
    "Alana, from the planet Landfall, and Marko, from its warring moon Wreath, fall in love and have a daughter, Hazel. Hunted by both sides of a galaxy-wide war \u2014 and by bounty hunters, royalty and ghosts \u2014 the family survives the margins of an endless conflict, narrated by Hazel herself.",
    'Two soldiers from warring races fall in love, have a child, and flee across a wild science-fantasy galaxy with bounty hunters on their heels.',
    [["Alana", "A Landfall soldier who deserts with her enemy\u2019s child on the way."], ["Marko", "A Wreath wizard-soldier, Alana\u2019s lover, sworn never to kill again."], ["Hazel", "Their daughter, the war\u2019s most wanted infant \u2014 and the story\u2019s narrator."], ["Izabel", "A teenage ghost from a comet who becomes Hazel\u2019s babysitter."], ["Prince IV", "A Wreath royal agent hunting the family across the galaxy."], ["The Will", "A freelance bounty hunter whose lies to himself cost him dearly."]]],
  ['Lore Olympus', 'Rachel Smythe', 'Webtoon', 'Romance', 'Webtoon', 2018,
    "Persephone, the young goddess of spring, arrives in the modernized city of Olympus and catches the eye of Hades, the wealthy king of the Underworld. Their slow-burn romance unfolds across gossip, mortal fads and the wounds the Greek gods carry from their own families.",
    'A modern retelling of Greek myth: Hades, the lonely king of the underworld, and Persephone, a naive spring goddess, find unexpected love.',
    [["Persephone", "The goddess of spring, naive on arrival, whose power is far greater than anyone suspects."], ["Hades", "The king of the Underworld, a solitary billionaire god drawn to Persephone."], ["Zeus", "King of the gods, whose impulses set disasters in motion."], ["Hera", "Queen of the gods, Persephone\u2019s mentor with wounds of her own."], ["Aphrodite", "The goddess of love, an early ally with sharp advice."], ["Apollo", "The sun god whose violation of Persephone drives the darkest arc."]]],
  ['Solo Leveling', 'Chugong', 'D&C Media', 'Action', 'Manhwa', 2018,
    "Sung Jinwoo is the world's weakest hunter \u2014 until a double dungeon nearly kills him and awakens a mysterious System only he can see. One level, one quest at a time, he grows into a power no ranking can explain, raising an army of shadows.",
    'The world’s weakest hunter awakens a mysterious system that lets him grow stronger with every dungeon he clears, alone.',
    [["Sung Jinwoo", "The world\u2019s weakest hunter who awakens the System and levels up alone."], ["Cha Hae-In", "An S-rank swordswoman, the only hunter who senses something different in Jinwoo."], ["Go Gunhee", "The aging S-rank chairman of the Korean Hunters Association."], ["Yoo Jinho", "A rich, loyal D-rank who partners with Jinwoo on raids."], ["Igris", "The Blood-Red Knight, Jinwoo\u2019s first and most loyal shadow soldier."], ["Thomas Andre", "The American S-rank national-level power, proud and mighty."]]],
  ['Spy x Family', 'Tatsuya Endo', 'Shueisha', 'Comedy', 'Manga', 2019,
    "The master spy known as Twilight must \"build a family\" to infiltrate an elite school. His adopted daughter, Anya, can read minds; his new wife, Yor, is a secret assassin. None of them knows the others' truth \u2014 and the world's fate rests on their pretend family.",
    'A master spy builds a fake family to complete his mission, unaware his wife is an assassin and his daughter can read minds.',
    [["Loid Forger (Twilight)", "The master spy building a family for Operation Strix."], ["Yor Forger", "Loid\u2019s wife, the Thorn Princess assassin, deadly and oblivious."], ["Anya Forger", "The telepathic adopted daughter who knows every secret but can\u2019t say."], ["Bond", "The clairvoyant future-seeing dog who joins the family."], ["Sylvia Sherwood", "Twilight\u2019s handler at WISE, dispatching the mission."], ["Damian Desmond", "The target\u2019s son and Anya\u2019s classmate \u2014 the key to the mission."]]],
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
    seed('comics', COMICS.map(([title, author, publisher, genre, category, release_year, story, description, characters]) => ({
      title, author, publisher, release_year, description, story, characters: JSON.stringify(characters.map(([name, role]) => ({ name, role }))),
      genre_id: idByName('genres', genre) ?? stacks.genres.peek().id,
      category_id: idByName('categories', category) ?? stacks.categories.peek().id,
      cover_image: seedCover(title),
    })));
  }
  if (stacks.admins.isEmpty() && seedAdmin?.username && seedAdmin?.password) {
    const password_hash = await bcrypt.hash(seedAdmin.password, 10);
    seed('admins', [{ username: seedAdmin.username, password_hash, role: 'admin' }]);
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
