import express from 'express';
import session from 'express-session';
import { publicRouter } from './routes/public.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { UPLOAD_DIR } from './services/covers.js';

// Express app without listen(), so tests can import it.
export const app = express();

// 3 MB: a 2 MB cover grows by a third when sent as base64.
app.use(express.json({ limit: '3mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

// Account session (readers and admins): httpOnly cookie, ends after 30 minutes without a request.
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-only-secret',
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 30 * 60 * 1000 },
}));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);

// Express 5 forwards errors from async handlers here.
app.use((err, req, res, next) => {
  if (err.name === 'StackUnderflowError') return res.status(400).json({ error: 'Stack is empty' });
  if (/UNIQUE constraint failed/.test(err.message)) return res.status(409).json({ error: 'Already exists' });
  if (/FOREIGN KEY constraint failed/.test(err.message)) return res.status(409).json({ error: 'In use by comics' });
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});
