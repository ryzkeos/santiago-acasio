import { CharacterTree } from '../src/tree/CharacterTree.js';

export const SEED_ROWS = [
  { id: 1, name: 'X-Men', parent_id: null },
  { id: 2, name: 'Professor X', parent_id: 1 },
  { id: 3, name: 'Wolverine', parent_id: 1 },
  { id: 4, name: 'Storm', parent_id: 1 },
  { id: 5, name: 'Cyclops', parent_id: 2 },
  { id: 6, name: 'Jean Grey', parent_id: 2 },
  { id: 7, name: 'X-23', parent_id: 3 },
  { id: 8, name: 'Cable', parent_id: 5 },
  { id: 9, name: 'Hope Summers', parent_id: 8 },
];

export function makeSeedTree() {
  return CharacterTree.fromRows(SEED_ROWS);
}
