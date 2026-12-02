import { useRef, useState } from 'react';
import { buildStack } from '../services/stackOps.js';

// Load a stack saved as an array, bottom to top. Anything else → start empty.
function load(key) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    return buildStack(Array.isArray(saved) ? saved : []);
  } catch {
    return buildStack([]);
  }
}

function save(key, stack) {
  try {
    sessionStorage.setItem(key, JSON.stringify(stack.toArray().reverse()));
  } catch {
    // storage blocked: the stack still works for this visit
  }
}

// Wraps a Stack so React re-renders after a change. React can't see inside the stack,
// so every change goes through update(), which saves and bumps a counter.
export function useStack(key) {
  const ref = useRef(null);
  if (ref.current === null) ref.current = load(key);
  const [, setVersion] = useState(0);
  const stack = ref.current;

  const update = (change) => {
    const result = change(stack);
    save(key, stack);
    setVersion((v) => v + 1);
    return result;
  };

  return { stack, update, items: stack.toArray() };
}
