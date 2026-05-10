import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db.js';
import { signToken, authMiddleware } from '../auth.js';

const router = Router();

router.post('/register', async (req, res) => {
  const { username, password, displayName } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });
  if (username.length < 3 || username.length > 24) return res.status(400).json({ error: 'username 3-24 chars' });
  if (!/^[a-zA-Z0-9_]+$/.test(username)) return res.status(400).json({ error: 'username: a-z, 0-9, _' });
  if (password.length < 4) return res.status(400).json({ error: 'password too short' });

  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) return res.status(409).json({ error: 'username taken' });

  const hash = await bcrypt.hash(password, 10);
  const result = db.prepare(
    'INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)'
  ).run(username, hash, displayName || username);

  const user = { id: result.lastInsertRowid, username, displayName: displayName || username };
  const token = signToken({ id: user.id, username });
  res.json({ token, user });
});

router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!row) return res.status(401).json({ error: 'invalid credentials' });
  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) return res.status(401).json({ error: 'invalid credentials' });
  const token = signToken({ id: row.id, username: row.username });
  res.json({
    token,
    user: { id: row.id, username: row.username, displayName: row.display_name, avatar: row.avatar, bio: row.bio }
  });
});

router.get('/me', authMiddleware, (req, res) => {
  const row = db.prepare('SELECT id, username, display_name, avatar, bio FROM users WHERE id = ?').get(req.user.id);
  if (!row) return res.status(404).json({ error: 'not found' });
  res.json({ id: row.id, username: row.username, displayName: row.display_name, avatar: row.avatar, bio: row.bio });
});

router.patch('/me', authMiddleware, (req, res) => {
  const { displayName, bio, avatar } = req.body || {};
  db.prepare('UPDATE users SET display_name = COALESCE(?, display_name), bio = COALESCE(?, bio), avatar = COALESCE(?, avatar) WHERE id = ?')
    .run(displayName ?? null, bio ?? null, avatar ?? null, req.user.id);
  const row = db.prepare('SELECT id, username, display_name, avatar, bio FROM users WHERE id = ?').get(req.user.id);
  res.json({ id: row.id, username: row.username, displayName: row.display_name, avatar: row.avatar, bio: row.bio });
});

router.get('/users/search', authMiddleware, (req, res) => {
  const q = (req.query.q || '').toString().trim();
  if (!q) return res.json([]);
  const rows = db.prepare(
    `SELECT id, username, display_name, avatar FROM users
     WHERE username LIKE ? AND id != ? LIMIT 20`
  ).all(`%${q}%`, req.user.id);
  res.json(rows.map(r => ({ id: r.id, username: r.username, displayName: r.display_name, avatar: r.avatar })));
});

export default router;
