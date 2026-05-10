import React, { useState } from 'react';
import Avatar from './Avatar.jsx';
import { api } from '../api.js';

export default function ProfileModal({ user, onClose, onSaved }) {
  const [displayName, setDisplayName] = useState(user.displayName || '');
  const [bio, setBio] = useState(user.bio || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function save() {
    setSaving(true); setErr('');
    try {
      const u = await api.updateMe({ displayName, bio });
      onSaved(u);
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Мой профиль</h3>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
            <Avatar user={{ ...user, displayName }} size={72} />
            <div>
              <div style={{ fontSize: 18, fontWeight: 500 }}>{displayName || user.username}</div>
              <div style={{ color: 'var(--text-secondary)', fontSize: 14 }}>@{user.username}</div>
            </div>
          </div>

          {err && <div className="err" style={{ background:'#5b2424', color:'#ffb4b4', padding:'8px 12px', borderRadius:8, marginBottom:10 }}>{err}</div>}

          <div className="field" style={{ marginBottom: 12 }}>
            <label style={{ display:'block', fontSize:13, color:'var(--text-secondary)', marginBottom:6 }}>Имя</label>
            <input
              style={{ width: '100%', padding: '10px 12px', background: 'var(--bg-mid)', border: 0, borderRadius: 8, color: 'var(--text)' }}
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              maxLength={40}
            />
          </div>

          <div className="field">
            <label style={{ display:'block', fontSize:13, color:'var(--text-secondary)', marginBottom:6 }}>О себе</label>
            <textarea
              style={{ width: '100%', padding: '10px 12px', background: 'var(--bg-mid)', border: 0, borderRadius: 8, color: 'var(--text)', minHeight: 80, resize: 'vertical' }}
              value={bio}
              onChange={e => setBio(e.target.value)}
              maxLength={200}
              placeholder="Несколько слов о себе"
            />
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-text" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? '...' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  );
}
