import React, { useEffect, useRef, useState, useCallback } from 'react';
import { api } from '../api.js';
import { getSocket } from '../socket.js';
import Sidebar from '../components/Sidebar.jsx';
import ChatWindow from '../components/ChatWindow.jsx';
import CallModal from '../components/CallModal.jsx';
import ProfileModal from '../components/ProfileModal.jsx';

export default function Main({ user, onLogout, onUserUpdate }) {
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [presence, setPresence] = useState({}); // userId -> online bool
  const [incomingCall, setIncomingCall] = useState(null);
  const [outgoingCall, setOutgoingCall] = useState(null);
  const [showProfile, setShowProfile] = useState(false);

  const socketRef = useRef(null);

  useEffect(() => {
    const s = getSocket();
    socketRef.current = s;

    function onConnect() {
      api.listChats().then(setChats);
    }
    function onMessage(msg) {
      // обновим last preview / поднимем чат вверх
      setChats(prev => {
        const idx = prev.findIndex(c => c.id === msg.chatId);
        if (idx === -1) {
          // новый чат — перезагрузим список
          api.listChats().then(setChats);
          return prev;
        }
        const updated = {
          ...prev[idx],
          lastMessage: msg.type === 'text' ? msg.content : (msg.type === 'sticker' ? msg.content : (msg.type === 'gift' ? msg.content : null)),
          lastMessageType: msg.type,
          lastMessageAt: msg.createdAt,
          lastSenderId: msg.senderId
        };
        const arr = [updated, ...prev.filter(c => c.id !== msg.chatId)];
        return arr;
      });
    }
    function onPresence({ userId, online }) {
      setPresence(p => ({ ...p, [userId]: online }));
    }
    function onIncomingCall(payload) {
      setIncomingCall(payload);
    }

    s.on('connect', onConnect);
    s.on('message:new', onMessage);
    s.on('presence', onPresence);
    s.on('call:incoming', onIncomingCall);
    s.on('connect_error', (e) => console.warn('socket error', e.message));

    if (s.connected) onConnect();

    return () => {
      s.off('connect', onConnect);
      s.off('message:new', onMessage);
      s.off('presence', onPresence);
      s.off('call:incoming', onIncomingCall);
    };
  }, []);

  // запросить presence для всех собеседников
  useEffect(() => {
    if (!socketRef.current || !chats.length) return;
    const ids = new Set();
    chats.forEach(c => c.members?.forEach(m => { if (m.id !== user.id) ids.add(m.id); }));
    socketRef.current.emit('presence:get', Array.from(ids), (map) => {
      if (map) setPresence(p => ({ ...p, ...map }));
    });
  }, [chats, user.id]);

  const openChat = useCallback((chatId) => setActiveChatId(chatId), []);
  const startPrivate = useCallback(async (otherUser) => {
    const { id } = await api.openPrivateChat(otherUser.id);
    const fresh = await api.listChats();
    setChats(fresh);
    setActiveChatId(id);
  }, []);

  const startCall = useCallback((chat, callType) => {
    if (chat.type !== 'private') {
      alert('Звонки доступны только в приватных чатах');
      return;
    }
    const other = chat.members.find(m => m.id !== user.id);
    if (!other) return;
    setOutgoingCall({ user: other, chatId: chat.id, callType, isInitiator: true });
  }, [user.id]);

  const acceptCall = useCallback(() => {
    setOutgoingCall({
      user: incomingCall.fromUser,
      chatId: incomingCall.chatId,
      callType: incomingCall.callType,
      isInitiator: false,
      remoteOffer: incomingCall.offer
    });
    setIncomingCall(null);
  }, [incomingCall]);

  const rejectCall = useCallback(() => {
    if (incomingCall) {
      socketRef.current?.emit('call:reject', { toUserId: incomingCall.fromUserId });
    }
    setIncomingCall(null);
  }, [incomingCall]);

  const activeChat = chats.find(c => c.id === activeChatId);

  return (
    <div className="app">
      <Sidebar
        user={user}
        chats={chats}
        activeChatId={activeChatId}
        presence={presence}
        onSelectChat={openChat}
        onStartPrivate={startPrivate}
        onLogout={onLogout}
        onShowProfile={() => setShowProfile(true)}
      />
      <ChatWindow
        key={activeChatId}
        user={user}
        chat={activeChat}
        presence={presence}
        onStartCall={startCall}
      />

      {(incomingCall || outgoingCall) && (
        <CallModal
          user={user}
          incoming={incomingCall}
          outgoing={outgoingCall}
          onAccept={acceptCall}
          onReject={rejectCall}
          onEnd={() => { setOutgoingCall(null); }}
        />
      )}

      {showProfile && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfile(false)}
          onSaved={(u) => { onUserUpdate(u); setShowProfile(false); }}
        />
      )}
    </div>
  );
}
