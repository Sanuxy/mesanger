import React, { useEffect, useState } from 'react';
import Auth from './pages/Auth.jsx';
import Main from './pages/Main.jsx';
import { tokenStore, userStore, api } from './api.js';
import { connectSocket, disconnectSocket } from './socket.js';

export default function App() {
  const [user, setUser] = useState(userStore.get());
  const [ready, setReady] = useState(!tokenStore.get());

  useEffect(() => {
    const token = tokenStore.get();
    if (!token) { setReady(true); return; }
    api.me().then(u => {
      userStore.set(u);
      setUser(u);
      setReady(true);
    }).catch(() => {
      tokenStore.clear();
      setUser(null);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (user) connectSocket();
    else disconnectSocket();
  }, [user]);

  function handleAuth(u) { setUser(u); }
  function handleLogout() {
    disconnectSocket();
    tokenStore.clear();
    setUser(null);
  }

  if (!ready) return null;
  if (!user) return <Auth onAuth={handleAuth} />;
  return <Main user={user} onLogout={handleLogout} onUserUpdate={u => { setUser(u); userStore.set(u); }} />;
}
