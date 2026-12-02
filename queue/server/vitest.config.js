import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Tests must never touch the real data/comics.db file.
    env: { DB_PATH: ':memory:' },
  },
});
