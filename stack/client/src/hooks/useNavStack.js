import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useStack } from './useStack.js';

// backStack + forwardStack drive the in-app Back/Forward buttons (SPEC §3.3).
// Visiting a page pushes the previous page to back and clears forward.
// Replace navigations (search typing) don't count as a visit.
export function useNavStack() {
  const back = useStack('backStack');
  const forward = useStack('forwardStack');
  const location = useLocation();
  const navType = useNavigationType();
  const navigate = useNavigate();
  const here = location.pathname + location.search;

  const prev = useRef(null); // page we were on before this location
  const moving = useRef(false); // true while Back/Forward does its own navigate()

  useEffect(() => {
    const from = prev.current;
    prev.current = here;
    if (moving.current) { moving.current = false; return; }
    if (from === null || from === here || navType === 'REPLACE') return;
    back.update((s) => s.push(from));
    forward.update((s) => { while (!s.isEmpty()) s.pop(); });
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pop one stack, push the current page onto the other, then go.
  const move = (fromStack, toStack) => {
    if (fromStack.stack.isEmpty()) return;
    const target = fromStack.update((s) => s.pop());
    toStack.update((s) => s.push(here));
    moving.current = true;
    navigate(target);
  };

  return {
    back: { size: back.stack.size(), go: () => move(back, forward) },
    forward: { size: forward.stack.size(), go: () => move(forward, back) },
  };
}
