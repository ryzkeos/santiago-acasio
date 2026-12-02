import { useState } from 'react';

// Light/dark toggle: a .dark class on <html>, remembered in localStorage.
export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {
      // storage blocked: the toggle still works for this visit
    }
    setDark(next);
  };

  return { dark, toggle };
}
