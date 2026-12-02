import { removeById } from '../services/stackOps.js';
import { useStack } from './useStack.js';

// readingStack: top = next comic to read. Holds { id, title, author, cover_image }.
export function useReadingPile() {
  const { stack, update, items } = useStack('readingStack');

  const has = (id) => items.some((c) => c.id === id);

  // No duplicates: a comic already in the pile isn't pushed again.
  const add = (comic) => {
    if (has(comic.id)) return;
    update((s) => s.push({ id: comic.id, title: comic.title, author: comic.author, cover_image: comic.cover_image }));
  };

  // Pop the top comic and return it (null when the pile is empty).
  const readNext = () => update((s) => (s.isEmpty() ? null : s.pop()));

  // Take one comic out of the pile by id, wherever it sits.
  const remove = (id) => update((s) => removeById(s, id));

  const peek = () => (stack.isEmpty() ? null : stack.peek());

  const clear = () => update((s) => { while (!s.isEmpty()) s.pop(); });

  return { items, size: stack.size(), has, add, readNext, remove, peek, clear };
}
