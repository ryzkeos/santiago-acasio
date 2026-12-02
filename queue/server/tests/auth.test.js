import { describe, it, expect, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../src/app.js';
import { db } from '../src/db/connection.js';
import { JWT_SECRET } from '../src/config.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';
import { resetDb, loginAs } from './helpers.js';

beforeEach(resetDb);

describe('POST /api/auth/login', () => {
  it.each([
    ['admin', 'admin123', 'admin'],
    ['clerk', 'clerk123', 'clerk'],
  ])('logs in %s and never returns the password hash', async (username, password, role) => {
    const res = await request(app).post('/api/auth/login').send({ username, password });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({
      id: expect.any(Number),
      username,
      fullName: expect.any(String),
      role,
      avatar: null,
    });
    expect(JSON.stringify(res.body)).not.toMatch(/hash|\$2[aby]\$/);
  });

  it('signs a token with sub, role, username that expires in 8h', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'clerk', password: 'clerk123' });
    const payload = jwt.verify(res.body.token, JWT_SECRET);
    expect(payload).toMatchObject({ sub: res.body.user.id, role: 'clerk', username: 'clerk' });
    expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
  });

  it('rejects a wrong password, unknown user and inactive user with the same 401', async () => {
    db.prepare("UPDATE users SET active = 0 WHERE username = 'clerk'").run();
    const bodies = [];
    for (const creds of [
      { username: 'admin', password: 'nope' },
      { username: 'ghost', password: 'admin123' },
      { username: 'clerk', password: 'clerk123' },
    ]) {
      const res = await request(app).post('/api/auth/login').send(creds);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      bodies.push(res.body);
    }
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
  });

  it('returns 400 when username or password is missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/auth/me', () => {
  it('returns the user for a valid token', async () => {
    const token = await loginAs(request, app, 'admin', 'admin123');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: 'admin', role: 'admin', fullName: 'Store Owner' });
    expect(JSON.stringify(res.body)).not.toMatch(/hash/);
  });

  it('401 UNAUTHENTICATED with no token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('401 for a garbage token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer nonsense');
    expect(res.status).toBe(401);
  });

  it('401 once the user has been deactivated', async () => {
    const token = await loginAs(request, app, 'clerk', 'clerk123');
    db.prepare("UPDATE users SET active = 0 WHERE username = 'clerk'").run();
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });
});

describe('requireRole', () => {
  // Test-only probe until M4 adds real admin routes.
  const probe = express();
  probe.get('/admin-only', requireAuth, requireRole('admin'), (req, res) => res.json({ ok: true }));
  probe.use(errorHandler);

  it('403 FORBIDDEN for a clerk on an admin-only route', async () => {
    const token = await loginAs(request, app, 'clerk', 'clerk123');
    const res = await request(probe).get('/admin-only').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('lets an admin through', async () => {
    const token = await loginAs(request, app, 'admin', 'admin123');
    const res = await request(probe).get('/admin-only').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

describe('PATCH /api/auth/me', () => {
  it('updates the profile and requires the current password to change it', async () => {
    resetDb();
    const token = await loginAs(request, app, 'clerk', 'clerk123');
    const patch = (body) => request(app).patch('/api/auth/me').set('Authorization', `Bearer ${token}`).send(body);

    const bad = await patch({ fullName: 'A', username: 'clerk', currentPassword: 'x', newPassword: 'secret9' });
    expect(bad.status).toBe(400);
    expect((await patch({ fullName: 'A', username: 'admin' })).status).toBe(409);

    const ok = await patch({ fullName: 'New Name', username: 'desk', currentPassword: 'clerk123', newPassword: 'secret9' });
    expect(ok.body.user).toMatchObject({ fullName: 'New Name', username: 'desk' });
    expect(await loginAs(request, app, 'desk', 'secret9')).toBeTruthy();
  });
});

describe('PATCH /api/auth/me/avatar', () => {
  it('saves, returns and removes a photo, and rejects other input', async () => {
    resetDb();
    const token = await loginAs(request, app, 'clerk', 'clerk123');
    const auth = { Authorization: `Bearer ${token}` };
    const patch = (avatar) => request(app).patch('/api/auth/me/avatar').set(auth).send({ avatar });
    const photo = 'data:image/jpeg;base64,AAAA';

    expect((await patch('https://example.com/a.png')).status).toBe(400);
    expect((await patch(photo)).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(auth)).body.user.avatar).toBe(photo);
    expect((await patch(null)).body.user.avatar).toBeNull();
  });
});
