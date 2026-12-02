import { removeById } from '../services/stackOps.js';
import { useStack } from './useStack.js';

// finishedStack: top = the comic finished most recently. readNext() in the reading pile
// returns the popped comic; finish() records it here.
export function useFinishedPile() {
  const { stack, update, items } = useStack('finishedStack');

  const finish = (comic) =>
    update((s) => {
      // one entry per comic: take an older one out before pushing the fresh view
      for (const item of s.toArray()) if (item.id === comic.id) { removeById(s, comic.id); break; }
      s.push({ id: comic.id, title: comic.title, author: comic.author, cover_image: comic.cover_image, finishedAt: Date.now() });
    });

  const clear = () => update((s) => { while (!s.isEmpty()) s.pop(); });

  const count = () => stack.size();
  return { items, count, finish, clear };
}
