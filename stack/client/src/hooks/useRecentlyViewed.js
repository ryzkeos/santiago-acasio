import { removeById } from '../services/stackOps.js';
import { useStack } from './useStack.js';

const LIMIT = 10;

// recentStack: top = last comic viewed. Holds { id, title, author } so the panel needs no fetch.
export function useRecentlyViewed() {
  const { stack, update, items } = useStack('recentStack');

  const view = (comic) =>
    update((s) => {
      removeById(s, comic.id); // already in the stack → take it out first, so it shows once, on top
      s.push({ id: comic.id, title: comic.title, author: comic.author });
      if (s.size() > LIMIT) removeById(s, s.toArray().at(-1).id); // drop the oldest (bottom)
    });

  const clear = () => update((s) => { while (!s.isEmpty()) s.pop(); });

  return { items, size: stack.size(), view, clear };
}
