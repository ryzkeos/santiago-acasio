// Dev fallback keeps a fresh clone runnable without a .env file.
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
