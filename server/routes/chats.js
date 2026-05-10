import { Router } from 'express';
import db from '../db.js';
import { authMiddleware } from '../auth.js';

const router = Router();
router.use(authMiddleware);

// Получить список чатов текущего пользователя
router.get('/', (req, res) => {
  const userId = req.user.id;
  const rows = db.prepare(`
    SELECT c.id, c.type, c.name, c.avatar,
      (SELECT m.content FROM messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
      (SELECT m.type FROM messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message_type,
      (SELECT m.created_at FROM messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message_at,
      (SELECT m.sender_id FROM messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_sender_id
    FROM chats c
    JOIN chat_members cm ON cm.chat_id = c.id
    WHERE cm.user_id = ?
    ORDER BY COALESCE(last_message_at, c.created_at) DESC
  `).all(userId);

  // Подгружаем участников и определяем имя для приватных чатов
  const result = rows.map(chat => {
    const members = db.prepare(`
      SELECT u.id, u.username, u.display_name AS displayName, u.avatar, u.last_seen AS lastSeen
      FROM users u JOIN chat_members cm ON cm.user_id = u.id
      WHERE cm.chat_id = ?
    `).all(chat.id);

    let name = chat.name;
    let avatar = chat.avatar;
    if (chat.type === 'private') {
      const other = members.find(m => m.id !== userId);
      if (other) {
        name = other.displayName || other.username;
        avatar = other.avatar;
      }
    }
    return {
      id: chat.id,
      type: chat.type,
      name,
      avatar,
      members,
      lastMessage: chat.last_message,
      lastMessageType: chat.last_message_type,
      lastMessageAt: chat.last_message_at,
      lastSenderId: chat.last_sender_id
    };
  });

  res.json(result);
});

// Создать или получить приватный чат с другим пользователем
router.post('/private', (req, res) => {
  const userId = req.user.id;
  const { userId: otherId } = req.body || {};
  if (!otherId || otherId === userId) return res.status(400).json({ error: 'invalid userId' });

  const other = db.prepare('SELECT id FROM users WHERE id = ?').get(otherId);
  if (!other) return res.status(404).json({ error: 'user not found' });

  // Поиск существующего приватного чата
  const existing = db.prepare(`
    SELECT c.id FROM chats c
    JOIN chat_members a ON a.chat_id = c.id AND a.user_id = ?
    JOIN chat_members b ON b.chat_id = c.id AND b.user_id = ?
    WHERE c.type = 'private'
    LIMIT 1
  `).get(userId, otherId);

  let chatId;
  if (existing) {
    chatId = existing.id;
  } else {
    const tx = db.transaction(() => {
      const r = db.prepare('INSERT INTO chats (type, created_by) VALUES (?, ?)').run('private', userId);
      const id = r.lastInsertRowid;
      db.prepare('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)').run(id, userId);
      db.prepare('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)').run(id, otherId);
      return id;
    });
    chatId = tx();
  }

  res.json({ id: chatId });
});

// Создать групповой чат
router.post('/group', (req, res) => {
  const userId = req.user.id;
  const { name, memberIds } = req.body || {};
  if (!name || !Array.isArray(memberIds)) return res.status(400).json({ error: 'name and memberIds required' });

  const tx = db.transaction(() => {
    const r = db.prepare('INSERT INTO chats (type, name, created_by) VALUES (?, ?, ?)').run('group', name, userId);
    const id = r.lastInsertRowid;
    db.prepare('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)').run(id, userId);
    const stmt = db.prepare('INSERT OR IGNORE INTO chat_members (chat_id, user_id) VALUES (?, ?)');
    for (const m of memberIds) {
      if (m !== userId) stmt.run(id, m);
    }
    return id;
  });
  res.json({ id: tx() });
});

// Получить сообщения чата
router.get('/:chatId/messages', (req, res) => {
  const userId = req.user.id;
  const chatId = parseInt(req.params.chatId, 10);
  const before = req.query.before ? parseInt(req.query.before, 10) : null;

  const member = db.prepare('SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?').get(chatId, userId);
  if (!member) return res.status(403).json({ error: 'not a member' });

  const rows = before
    ? db.prepare(`SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name, u.avatar AS sender_avatar
                  FROM messages m JOIN users u ON u.id = m.sender_id
                  WHERE m.chat_id = ? AND m.id < ? ORDER BY m.id DESC LIMIT 50`).all(chatId, before)
    : db.prepare(`SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name, u.avatar AS sender_avatar
                  FROM messages m JOIN users u ON u.id = m.sender_id
                  WHERE m.chat_id = ? ORDER BY m.id DESC LIMIT 50`).all(chatId);

  res.json(rows.reverse().map(m => ({
    id: m.id,
    chatId: m.chat_id,
    senderId: m.sender_id,
    senderUsername: m.sender_username,
    senderDisplayName: m.sender_display_name,
    senderAvatar: m.sender_avatar,
    type: m.type,
    content: m.content,
    fileUrl: m.file_url,
    fileName: m.file_name,
    fileSize: m.file_size,
    replyTo: m.reply_to,
    createdAt: m.created_at
  })));
});

export default router;
