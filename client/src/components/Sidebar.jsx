import React, { useState, useEffect } from 'react';
import Avatar from './Avatar.jsx';
import { api } from '../api.js';
import { formatDate, lastMessagePreview } from '../utils.js';

export default function Sidebar({ user, chats, activeChatId, presence, onSelectChat, onStartPrivate, onLogout, onShowProfile }) {
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!search.trim()) { setSearchResults([]); return; }
    const t = setTimeout(() => {
      api.searchUsers(search.trim()).then(setSearchResults).catch(() => setSearchResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  function handleStartChat(u) {
    setSearch('');
    setSearchResults([]);
    onStartPrivate(u);
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header" style={{ position: 'relative' }}>
        <button className="menu-btn" onClick={() => setMenuOpen(o => !o)} title="Меню">☰</button>
        <div className="search-box">
          <input
            type="text"
            placeholder="Поиск пользователей..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        {menuOpen && (
          <div className="dropdown" onClick={() => setMenuOpen(false)}>
            <button onClick={onShowProfile}>👤 Мой профиль</button>
            <button onClick={() => { navigator.clipboard.writeText('@'+user.username).catch(()=>{}); }}>📋 Копировать @{user.username}</button>
            <button onClick={onLogout}>🚪 Выйти</button>
          </div>
        )}
      </div>

      <div className="chat-list">
        {search && searchResults.length > 0 && (
          <div style={{ padding: '8px 14px' }}>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '6px 0' }}>Пользователи</div>
            {searchResults.map(u => (
              <div key={u.id} className="user-result" onClick={() => handleStartChat(u)}>
                <Avatar user={u} size={40} online={presence[u.id]} />
                <div>
                  <div className="user-result-name">{u.displayName || u.username}</div>
                  <div className="user-result-username">@{u.username}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        {search && searchResults.length === 0 && (
          <div className="chat-list-empty" style={{ padding: 20 }}>
            Никого не найдено
          </div>
        )}
        {!search && chats.length === 0 && (
          <div className="chat-list-empty">
            <div style={{ fontSize: 50, marginBottom: 12 }}>💬</div>
            Чатов пока нет.<br />Найди кого-нибудь через поиск выше.
          </div>
        )}
        {!search && chats.map(chat => {
          const other = chat.type === 'private' && chat.members?.find(m => m.id !== user.id);
          const isOnline = other ? presence[other.id] : false;
          return (
            <div
              key={chat.id}
              className={'chat-item ' + (chat.id === activeChatId ? 'active' : '')}
              onClick={() => onSelectChat(chat.id)}
            >
              <Avatar
                id={other?.id || chat.id}
                name={chat.name}
                src={chat.avatar}
                online={isOnline}
              />
              <div className="chat-item-body">
                <div className="chat-item-row">
                  <div className="chat-item-name">{chat.name || 'Чат'}</div>
                  {chat.lastMessageAt && (
                    <div className="chat-item-time">{formatDate(chat.lastMessageAt)}</div>
                  )}
                </div>
                <div className="chat-item-row">
                  <div className="chat-item-last">
                    {chat.lastSenderId === user.id ? <span style={{ color: 'var(--accent)' }}>Вы: </span> : ''}
                    {lastMessagePreview(chat) || 'Нет сообщений'}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
