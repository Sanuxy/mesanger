const TOKEN_KEY = 'messenger_token';
const USER_KEY = 'messenger_user';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); }
};

export const userStore = {
  get: () => {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); }
    catch { return null; }
  },
  set: (u) => localStorage.setItem(USER_KEY, JSON.stringify(u))
};

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = tokenStore.get();
  if (token) headers.Authorization = 'Bearer ' + token;
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch('/api' + path, { ...options, headers });
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new Error((data && data.error) || ('HTTP ' + res.status));
  return data;
}

export const api = {
  register: (username, password, displayName) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify({ username, password, displayName }) }),
  login: (username, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  me: () => request('/auth/me'),
  updateMe: (data) => request('/auth/me', { method: 'PATCH', body: JSON.stringify(data) }),
  searchUsers: (q) => request('/auth/users/search?q=' + encodeURIComponent(q)),

  listChats: () => request('/chats'),
  openPrivateChat: (userId) => request('/chats/private', { method: 'POST', body: JSON.stringify({ userId }) }),
  createGroup: (name, memberIds) => request('/chats/group', { method: 'POST', body: JSON.stringify({ name, memberIds }) }),
  getMessages: (chatId, before) => request('/chats/' + chatId + '/messages' + (before ? '?before=' + before : '')),

  getStickers: () => request('/stickers'),
  getGifts: () => request('/gifts'),

  upload: async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/upload', { method: 'POST', body: fd });
  }
};
