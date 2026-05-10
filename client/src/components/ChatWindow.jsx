import React, { useEffect, useRef, useState, useCallback } from 'react';
import Avatar from './Avatar.jsx';
import Message from './Message.jsx';
import Composer from './Composer.jsx';
import { api } from '../api.js';
import { getSocket } from '../socket.js';
import { formatLastSeen, formatDayDivider } from '../utils.js';

export default function ChatWindow({ user, chat, presence, onStartCall }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [typingUsers, setTypingUsers] = useState({}); // userId -> bool
  const messagesRef = useRef(null);
  const typingTimers = useRef({});

  useEffect(() => {
    if (!chat) { setMessages([]); return; }
    setLoading(true);
    api.getMessages(chat.id).then(msgs => {
      setMessages(msgs);
      setLoading(false);
      requestAnimationFrame(() => {
        if (messagesRef.current) messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
      });
    }).catch(() => setLoading(false));
  }, [chat?.id]);

  useEffect(() => {
    if (!chat) return;
    const s = getSocket();
    function onMessage(msg) {
      if (msg.chatId !== chat.id) return;
      setMessages(prev => {
        // дедуп по clientId
        if (msg.clientId && prev.some(m => m.clientId === msg.clientId)) {
          return prev.map(m => m.clientId === msg.clientId ? { ...m, ...msg, _local: false } : m);
        }
        if (prev.some(m => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      // прокрутка вниз
      requestAnimationFrame(() => {
        const el = messagesRef.current;
        if (!el) return;
        const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
        if (distance < 200 || msg.senderId === user.id) {
          el.scrollTop = el.scrollHeight;
        }
      });
    }
    function onTyping({ chatId, userId, isTyping }) {
      if (chatId !== chat.id || userId === user.id) return;
      setTypingUsers(p => ({ ...p, [userId]: isTyping }));
      clearTimeout(typingTimers.current[userId]);
      if (isTyping) {
        typingTimers.current[userId] = setTimeout(() => {
          setTypingUsers(p => ({ ...p, [userId]: false }));
        }, 4000);
      }
    }
    s.on('message:new', onMessage);
    s.on('typing', onTyping);
    return () => {
      s.off('message:new', onMessage);
      s.off('typing', onTyping);
    };
  }, [chat?.id, user.id]);

  const sendMessage = useCallback((data) => {
    if (!chat) return;
    const clientId = 'c_' + Date.now() + '_' + Math.random().toString(36).slice(2,7);
    const optimistic = {
      ...data,
      id: clientId,
      chatId: chat.id,
      senderId: user.id,
      senderUsername: user.username,
      senderDisplayName: user.displayName,
      senderAvatar: user.avatar,
      createdAt: Math.floor(Date.now()/1000),
      clientId,
      _local: true
    };
    setMessages(prev => [...prev, optimistic]);
    requestAnimationFrame(() => {
      const el = messagesRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
    getSocket().emit('message:send', { chatId: chat.id, ...data, clientId }, (resp) => {
      if (resp?.error) {
        alert('Не удалось отправить: ' + resp.error);
        setMessages(prev => prev.filter(m => m.clientId !== clientId));
      }
    });
  }, [chat, user]);

  const sendGift = useCallback((giftId) => {
    if (!chat) return;
    getSocket().emit('gift:send', { chatId: chat.id, giftId });
  }, [chat]);

  const onTyping = useCallback((isTyping) => {
    if (!chat) return;
    getSocket().emit('typing', { chatId: chat.id, isTyping });
  }, [chat]);

  if (!chat) {
    return (
      <main className="chat-pane">
        <div className="chat-empty">
          <div className="big">💬</div>
          <div className="badge">Выберите чат, чтобы начать общение</div>
        </div>
      </main>
    );
  }

  const other = chat.type === 'private' && chat.members?.find(m => m.id !== user.id);
  const isOnline = other ? presence[other.id] : false;
  const statusText = chat.type === 'private'
    ? (isOnline ? 'в сети' : (other?.lastSeen ? formatLastSeen(other.lastSeen) : 'не в сети'))
    : `${chat.members?.length || 0} участников`;

  // Группируем сообщения по дням
  const grouped = [];
  let lastDate = null;
  for (const m of messages) {
    const d = new Date((m.createdAt || 0) * 1000).toDateString();
    if (d !== lastDate) {
      grouped.push({ type: 'divider', key: 'd_' + d, label: formatDayDivider(m.createdAt) });
      lastDate = d;
    }
    grouped.push({ type: 'msg', key: m.id || m.clientId, msg: m });
  }

  const typingNames = Object.entries(typingUsers)
    .filter(([, v]) => v)
    .map(([uid]) => {
      const m = chat.members?.find(x => x.id === Number(uid));
      return m?.displayName || m?.username || '';
    }).filter(Boolean);

  return (
    <main className="chat-pane">
      <header className="chat-header">
        <Avatar
          id={other?.id || chat.id}
          name={chat.name}
          src={chat.avatar}
          online={isOnline}
        />
        <div className="chat-header-info">
          <div className="chat-header-name">{chat.name || 'Чат'}</div>
          <div className={'chat-header-status' + (isOnline ? ' online' : '')}>{statusText}</div>
        </div>
        <div className="chat-header-actions">
          <button className="icon-btn" title="Аудиозвонок" onClick={() => onStartCall(chat, 'audio')} disabled={chat.type !== 'private'}>📞</button>
          <button className="icon-btn" title="Видеозвонок" onClick={() => onStartCall(chat, 'video')} disabled={chat.type !== 'private'}>📹</button>
        </div>
      </header>

      <div className="messages" ref={messagesRef}>
        {loading && <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 20 }}>Загрузка...</div>}
        {!loading && messages.length === 0 && (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
            Сообщений пока нет. Напишите первое!
          </div>
        )}
        {grouped.map(item => {
          if (item.type === 'divider') {
            return <div className="day-divider" key={item.key}><span>{item.label}</span></div>;
          }
          return <Message key={item.key} msg={item.msg} isOwn={item.msg.senderId === user.id} showSender={chat.type === 'group'} />;
        })}
      </div>

      <div className="typing">
        {typingNames.length > 0 && `${typingNames.join(', ')} печатает...`}
      </div>

      <Composer onSend={sendMessage} onTyping={onTyping} onGift={sendGift} />
    </main>
  );
}
