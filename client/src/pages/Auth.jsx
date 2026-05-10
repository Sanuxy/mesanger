import React, { useState } from 'react';
import { api, tokenStore, userStore } from '../api.js';

export default function Auth({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr(''); setLoading(true);
    try {
      const res = mode === 'login'
        ? await api.login(username, password)
        : await api.register(username, password, displayName || username);
      tokenStore.set(res.token);
      userStore.set(res.user);
      onAuth(res.user);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-logo">✈️</div>
        <h1>{mode === 'login' ? 'Вход в Messenger' : 'Регистрация'}</h1>

        {err && <div className="err">{err}</div>}

        <div className="field">
          <label>Логин</label>
          <input
            type="text"
            value={username}
            onChange={e => setUsername(e.target.value.replace(/\s/g,''))}
            placeholder="username"
            autoFocus
            required
            minLength={3}
            maxLength={24}
            pattern="[a-zA-Z0-9_]+"
          />
        </div>

        {mode === 'register' && (
          <div className="field">
            <label>Имя (отображаемое)</label>
            <input
              type="text"
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              placeholder="Например, Александр"
              maxLength={40}
            />
          </div>
        )}

        <div className="field">
          <label>Пароль</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            minLength={4}
          />
        </div>

        <button className="btn-primary" disabled={loading}>
          {loading ? '...' : (mode === 'login' ? 'Войти' : 'Создать аккаунт')}
        </button>

        <div className="switch">
          {mode === 'login' ? (
            <>Нет аккаунта? <a onClick={() => { setMode('register'); setErr(''); }}>Зарегистрироваться</a></>
          ) : (
            <>Уже есть аккаунт? <a onClick={() => { setMode('login'); setErr(''); }}>Войти</a></>
          )}
        </div>
      </form>
    </div>
  );
}
