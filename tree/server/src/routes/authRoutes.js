import { Router } from 'express';
import { requireAuth } from '../services/authService.js';

export function authRoutes(authService) {
  const router = Router();
  const authenticate = requireAuth(authService);

  router.post('/signup', (req, res) => {
    const { username, password } = req.body ?? {};
    res.status(201).json(authService.signup(username, password));
  });

  router.post('/login', (req, res) => {
    const { username, password } = req.body ?? {};
    res.json(authService.login(username, password));
  });

  router.post('/logout', authenticate, (req, res) => {
    authService.logout(req.authToken);
    res.status(204).end();
  });

  router.get('/me', authenticate, (req, res) => {
    const { username, name, role } = req.user;
    res.json({ username, name, role });
  });

  return router;
}
