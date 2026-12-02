export const SEED_USERS = [
  { username: 'admin@local.com', password: 'admin777', name: 'John Ruenz', role: 'admin' },
  { username: 'demo', password: 'demo123', name: 'Demo', role: 'user' },
];

function group(rows) {
  return {
    nodes: rows.map(([name, parent, relationship, firstAppearance, bio = null]) => ({
      name, parent, relationship, firstAppearance, bio,
    })),
  };
}

export const SEED_GROUPS = [
  group([
    ['X-Men', null, null, 'X-Men #1 (1963)', 'Team of mutants founded by Charles Xavier.'],
    ['Professor X', 'X-Men', 'Founder of', 'X-Men #1 (1963)', 'Telepath who founded a school for gifted mutants.'],
    ['Wolverine', 'X-Men', 'Member of', 'The Incredible Hulk #181 (1974)'],
    ['Storm', 'X-Men', 'Member of', 'Giant-Size X-Men #1 (1975)'],
    ['Cyclops', 'Professor X', 'First student of', 'X-Men #1 (1963)'],
    ['Jean Grey', 'Professor X', 'Student of', 'X-Men #1 (1963)'],
    ['X-23', 'Wolverine', 'Clone of', 'NYX #3 (2004)'],
    ['Cable', 'Cyclops', 'Son of', 'The New Mutants #87 (1990)'],
    ['Hope Summers', 'Cable', 'Raised by', 'Messiah Complex (2007)', 'Mutant raised in the future by Cable, who kept her hidden from those hunting her.'],
  ]),
  group([
    ['Avengers', null, null, 'The Avengers #1 (1963)'],
    ['Captain America', 'Avengers', 'Leader of', 'Captain America Comics #1 (1941)'],
    ['Iron Man', 'Avengers', 'Founding member of', 'Tales of Suspense #39 (1963)'],
    ['Thor', 'Avengers', 'Founding member of', 'Journey into Mystery #83 (1962)'],
    ['Black Widow', 'Avengers', 'Member of', 'Tales of Suspense #52 (1964)'],
    ['Hulk', 'Avengers', 'Founding member of', 'The Incredible Hulk #1 (1962)'],
    ['Falcon', 'Captain America', 'Partner of', 'Captain America #117 (1969)'],
    ['Spider-Man', 'Iron Man', 'Mentored by', 'Amazing Fantasy #15 (1962)'],
    ['Hawkeye', 'Black Widow', 'Partner of', 'Tales of Suspense #57 (1964)'],
    ['Kate Bishop', 'Hawkeye', 'Mentored by', 'Young Avengers #1 (2005)'],
  ]),
  group([
    ['Justice League', null, null, 'The Brave and the Bold #28 (1960)'],
    ['Superman', 'Justice League', 'Founding member of', 'Action Comics #1 (1938)'],
    ['Batman', 'Justice League', 'Founding member of', 'Detective Comics #27 (1939)'],
    ['Wonder Woman', 'Justice League', 'Founding member of', 'All Star Comics #8 (1941)'],
    ['The Flash', 'Justice League', 'Founding member of', 'Showcase #4 (1956)'],
    ['Aquaman', 'Justice League', 'Founding member of', 'More Fun Comics #73 (1941)'],
    ['Supergirl', 'Superman', 'Cousin of', 'Action Comics #252 (1959)'],
    ['Nightwing', 'Batman', 'Trained by', 'Detective Comics #38 (1940)'],
    ['Kid Flash', 'The Flash', 'Mentored by', 'The Flash #110 (1959)'],
  ]),
];
