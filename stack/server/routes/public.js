import { Router } from 'express';
import { stacks } from '../services/stackStore.js';
import { findAll } from '../services/stackOps.js';

export const publicRouter = Router();

// A comic as the client sees it: its stack position (1 = top) and its genre/category names.
// Built once per request, so every comic is placed against the same snapshot of the stacks.
function presenter() {
  const ids = findAll(stacks.comics).map((c) => c.id);
  const names = (stack) => new Map(findAll(stack).map((x) => [x.id, x.name]));
  const genres = names(stacks.genres);
  const categories = names(stacks.categories);
  return (comic) => ({
    ...comic,
    position: ids.indexOf(comic.id) + 1,
    genre: genres.get(comic.genre_id) ?? 'Unknown',
    category: categories.get(comic.category_id) ?? 'Unknown',
  });
}

// GET /api/comics?q=&genre=&category= — top of stack first. q matches title or author.
publicRouter.get('/comics', (req, res) => {
  const q = String(req.query.q ?? '').trim().toLowerCase();
  const genre = Number(req.query.genre) || null;
  const category = Number(req.query.category) || null;
  const matches = findAll(stacks.comics, (c) =>
    (!q || c.title.toLowerCase().includes(q) || c.author.toLowerCase().includes(q)) &&
    (!genre || c.genre_id === genre) &&
    (!category || c.category_id === category));
  res.json(matches.map(presenter()));
});

publicRouter.get('/comics/:id', (req, res) => {
  const id = Number(req.params.id);
  const [comic] = findAll(stacks.comics, (c) => c.id === id);
  if (!comic) return res.status(404).json({ error: 'Comic not found' });
  res.json(presenter()(comic));
});

publicRouter.get('/genres', (req, res) => res.json(findAll(stacks.genres)));
publicRouter.get('/categories', (req, res) => res.json(findAll(stacks.categories)));
