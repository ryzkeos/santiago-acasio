import { createContext, useContext } from 'react';
import { useNavStack } from '../hooks/useNavStack.js';
import { useReadingPile } from '../hooks/useReadingPile.js';
import { useFinishedPile } from '../hooks/useFinishedPile.js';
import { useRecentlyViewed } from '../hooks/useRecentlyViewed.js';

// Shares the browser-side stacks across pages. Must sit inside the router.
const StackContext = createContext(null);

export function StackProvider({ children }) {
  const recent = useRecentlyViewed();
  const pile = useReadingPile();
  const finished = useFinishedPile();
  const { back, forward } = useNavStack();
  return <StackContext.Provider value={{ recent, back, forward, pile, finished }}>{children}</StackContext.Provider>;
}

export const useStacks = () => useContext(StackContext);
