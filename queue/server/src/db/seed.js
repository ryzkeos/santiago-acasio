import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { db } from './connection.js';

export const ADMIN = { username: 'admin@local.com', password: 'admin777', fullName: 'John Ruenz' };

export function seed(database = db) {
  database
    .prepare(
      `INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, 'admin')
       ON CONFLICT(username) DO UPDATE SET
         password_hash = excluded.password_hash, full_name = excluded.full_name, role = 'admin', active = 1`
    )
    .run(ADMIN.username, bcrypt.hashSync(ADMIN.password, 10), ADMIN.fullName);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed();
  console.log(`Admin ready: ${ADMIN.username} / ${ADMIN.password}`);
}
