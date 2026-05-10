import { Server } from 'socket.io';
import db from './db.js';
import { verifyToken } from './auth.js';
import { gifts as giftsCatalog } from './routes/catalog.js';

// userId -> Set<socketId>
const userSockets = new Map();

function addUserSocket(userId, socketId) {
  if (!userSockets.has(userId)) userSockets.set(userId, new Set());
  userSockets.get(userId).add(socketId);
}

function removeUserSocket(userId, socketId) {
  const set = userSockets.get(userId);
  if (!set) return;
  set.delete(socketId);
  if (set.size === 0) userSockets.delete(userId);
}

function isUserOnline(userId) {
  return userSockets.has(userId);
}

function getChatMemberIds(chatId) {
  return db.prepare('SELECT user_id FROM chat_members WHERE chat_id = ?').all(chatId).map(r => r.user_id);
}

export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET','POST'] },
    maxHttpBufferSize: 5e6
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    const data = token ? verifyToken(token) : null;
    if (!data) return next(new Error('unauthorized'));
    socket.userId = data.id;
    socket.username = data.username;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    addUserSocket(userId, socket.id);

    // Присоединиться ко всем своим чатам как комнатам
    const chatIds = db.prepare('SELECT chat_id FROM chat_members WHERE user_id = ?').all(userId).map(r => r.chat_id);
    for (const id of chatIds) socket.join('chat:' + id);
    socket.join('user:' + userId);

    // Уведомить контактов о появлении онлайн
    broadcastPresence(io, userId, true);

    socket.emit('ready', { userId });

    // ----- Сообщения -----
    socket.on('message:send', (payload, ack) => {
      try {
        const { chatId, type = 'text', content, fileUrl, fileName, fileSize, replyTo, clientId } = payload || {};
        if (!chatId || !['text','image','file','sticker','gift','voice','video','call'].includes(type)) {
          return ack?.({ error: 'bad params' });
        }
        const member = db.prepare('SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?').get(chatId, userId);
        if (!member) return ack?.({ error: 'not a member' });

        const r = db.prepare(
          `INSERT INTO messages (chat_id, sender_id, type, content, file_url, file_name, file_size, reply_to)
           VALUES (?,?,?,?,?,?,?,?)`
        ).run(chatId, userId, type, content || null, fileUrl || null, fileName || null, fileSize || null, replyTo || null);

        const row = db.prepare(`
          SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name, u.avatar AS sender_avatar
          FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?
        `).get(r.lastInsertRowid);

        const msg = {
          id: row.id,
          chatId: row.chat_id,
          senderId: row.sender_id,
          senderUsername: row.sender_username,
          senderDisplayName: row.sender_display_name,
          senderAvatar: row.sender_avatar,
          type: row.type,
          content: row.content,
          fileUrl: row.file_url,
          fileName: row.file_name,
          fileSize: row.file_size,
          replyTo: row.reply_to,
          createdAt: row.created_at,
          clientId
        };
        io.to('chat:' + chatId).emit('message:new', msg);
        ack?.({ ok: true, message: msg });
      } catch (e) {
        console.error('message:send', e);
        ack?.({ error: 'server error' });
      }
    });

    // Печатает...
    socket.on('typing', ({ chatId, isTyping }) => {
      if (!chatId) return;
      socket.to('chat:' + chatId).emit('typing', { chatId, userId, isTyping: !!isTyping });
    });

    // Прочитано
    socket.on('message:read', ({ chatId, messageId }) => {
      if (!chatId || !messageId) return;
      io.to('chat:' + chatId).emit('message:read', { chatId, messageId, userId });
    });

    // ----- Подарки -----
    socket.on('gift:send', ({ chatId, giftId }, ack) => {
      try {
        const gift = giftsCatalog.find(g => g.id === giftId);
        if (!gift) return ack?.({ error: 'unknown gift' });
        const member = db.prepare('SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?').get(chatId, userId);
        if (!member) return ack?.({ error: 'not a member' });

        const content = JSON.stringify(gift);
        const r = db.prepare(
          `INSERT INTO messages (chat_id, sender_id, type, content) VALUES (?,?,?,?)`
        ).run(chatId, userId, 'gift', content);

        const row = db.prepare(`
          SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name, u.avatar AS sender_avatar
          FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?
        `).get(r.lastInsertRowid);

        const msg = {
          id: row.id, chatId: row.chat_id, senderId: row.sender_id,
          senderUsername: row.sender_username, senderDisplayName: row.sender_display_name, senderAvatar: row.sender_avatar,
          type: 'gift', content: row.content, createdAt: row.created_at
        };
        io.to('chat:' + chatId).emit('message:new', msg);
        ack?.({ ok: true, message: msg });
      } catch (e) {
        console.error('gift:send', e);
        ack?.({ error: 'server error' });
      }
    });

    // ----- Звонки (WebRTC сигналинг) -----
    // Звонящий шлёт offer получателю по userId
    socket.on('call:offer', ({ toUserId, offer, callType, chatId }) => {
      const target = userSockets.get(toUserId);
      if (!target || target.size === 0) {
        socket.emit('call:unavailable', { toUserId });
        return;
      }
      const fromUser = db.prepare('SELECT id, username, display_name, avatar FROM users WHERE id = ?').get(userId);
      io.to('user:' + toUserId).emit('call:incoming', {
        fromUserId: userId,
        fromUser: { id: fromUser.id, username: fromUser.username, displayName: fromUser.display_name, avatar: fromUser.avatar },
        offer, callType, chatId
      });
    });

    socket.on('call:answer', ({ toUserId, answer }) => {
      io.to('user:' + toUserId).emit('call:answer', { fromUserId: userId, answer });
    });

    socket.on('call:ice', ({ toUserId, candidate }) => {
      io.to('user:' + toUserId).emit('call:ice', { fromUserId: userId, candidate });
    });

    socket.on('call:reject', ({ toUserId }) => {
      io.to('user:' + toUserId).emit('call:reject', { fromUserId: userId });
    });

    socket.on('call:end', ({ toUserId, chatId, durationSec }) => {
      io.to('user:' + toUserId).emit('call:end', { fromUserId: userId });
      // Сохраним системное сообщение о звонке
      if (chatId) {
        try {
          const content = JSON.stringify({ durationSec: durationSec || 0, callerId: userId });
          const r = db.prepare(
            `INSERT INTO messages (chat_id, sender_id, type, content) VALUES (?,?,?,?)`
          ).run(chatId, userId, 'call', content);
          const row = db.prepare(`
            SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name, u.avatar AS sender_avatar
            FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?
          `).get(r.lastInsertRowid);
          const msg = {
            id: row.id, chatId: row.chat_id, senderId: row.sender_id,
            senderUsername: row.sender_username, senderDisplayName: row.sender_display_name, senderAvatar: row.sender_avatar,
            type: 'call', content: row.content, createdAt: row.created_at
          };
          io.to('chat:' + chatId).emit('message:new', msg);
        } catch (e) { console.error(e); }
      }
    });

    // ----- Запрос статуса юзера -----
    socket.on('presence:get', (userIds, ack) => {
      const map = {};
      for (const id of (userIds || [])) map[id] = isUserOnline(id);
      ack?.(map);
    });

    socket.on('disconnect', () => {
      removeUserSocket(userId, socket.id);
      db.prepare('UPDATE users SET last_seen = ? WHERE id = ?').run(Math.floor(Date.now()/1000), userId);
      if (!isUserOnline(userId)) {
        broadcastPresence(io, userId, false);
      }
    });
  });

  return io;
}

function broadcastPresence(io, userId, online) {
  // Уведомляем все чаты, где состоит пользователь
  const chatIds = db.prepare('SELECT chat_id FROM chat_members WHERE user_id = ?').all(userId).map(r => r.chat_id);
  for (const id of chatIds) {
    io.to('chat:' + id).emit('presence', { userId, online, lastSeen: Math.floor(Date.now()/1000) });
  }
}
