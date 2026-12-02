import { db } from '../src/db/connection.js';
import { seed } from '../src/db/seed.js';

/** Resets the in-memory DB to the seeded users and products. */
export function resetDb() {
  seed(db);
}

export async function loginAs(request, app, username, password) {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  return res.body.token;
}
