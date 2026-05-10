import { io } from 'socket.io-client';
import { tokenStore } from './api.js';

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io({
      auth: { token: tokenStore.get() },
      autoConnect: false,
      transports: ['websocket', 'polling']
    });
  }
  return socket;
}

export function connectSocket() {
  const s = getSocket();
  s.auth = { token: tokenStore.get() };
  if (!s.connected) s.connect();
  return s;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
