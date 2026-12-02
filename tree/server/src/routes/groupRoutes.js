import { Router } from 'express';
import { AppError } from '../errors.js';
import { requireAuth } from '../services/authService.js';

function nodeBody(req, ...nameFields) {
  const body = req.body ?? {};
  if (Array.isArray(body) || nameFields.some((field) => body[field] != null && typeof body[field] !== 'string')) {
    throw new AppError('BAD_REQUEST');
  }
  return body;
}

function queryName(req) {
  if (typeof req.query.name === 'string') return req.query.name;
}

function starterBody(req) {
  const body = nodeBody(req, 'name');
  const { characters } = body;
  if (characters != null && (!Array.isArray(characters) || characters.some((row) => (
    !row || typeof row !== 'object' || Array.isArray(row)
    || ['name', 'parentName'].some((field) => row[field] != null && typeof row[field] !== 'string')
  )))) throw new AppError('BAD_REQUEST');
  return body;
}

export function groupRoutes(treeService, authService) {
  const router = Router();
  const authenticate = requireAuth(authService);

  router.get('/', (req, res) => {
    res.json(treeService.listGroups());
  });

  router.post('/', authenticate, (req, res) => {
    res.status(201).json(treeService.createGroup(starterBody(req), req.user));
  });

  router.get('/:groupId/tree', (req, res) => {
    res.json(treeService.getState(req.params.groupId));
  });

  router.get('/:groupId/search', (req, res) => {
    res.json(treeService.search(req.params.groupId, queryName(req)));
  });

  router.get('/:groupId/path', (req, res) => {
    res.json(treeService.findPath(req.params.groupId, queryName(req)));
  });

  router.get('/:groupId/suggest', (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    res.json(treeService.suggest(req.params.groupId, query));
  });

  router.get('/:groupId/relate', (req, res) => {
    const { a, b } = req.query;
    res.json(treeService.relate(req.params.groupId, typeof a === 'string' ? a : '', typeof b === 'string' ? b : ''));
  });

  router.post('/:groupId/nodes', authenticate, (req, res) => {
    res.status(201).json(treeService.addNode(req.params.groupId, nodeBody(req, 'name', 'parentName'), req.user));
  });

  router.patch('/:groupId/nodes/:name', authenticate, (req, res) => {
    const { groupId, name } = req.params;
    res.json(treeService.updateNode(groupId, name, nodeBody(req, 'name'), req.user));
  });

  router.delete('/:groupId/nodes/:name', authenticate, (req, res) => {
    const { groupId, name } = req.params;
    res.json(treeService.deleteNode(groupId, name, req.user));
  });

  return router;
}
