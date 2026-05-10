import React, { useEffect, useRef, useState } from 'react';
import StickerGiftPicker from './StickerGiftPicker.jsx';
import { api } from '../api.js';

export default function Composer({ onSend, onTyping, onGift }) {
  const [text, setText] = useState('');
  const [showAttach, setShowAttach] = useState(false);
  const [showPicker, setShowPicker] = useState(null); // 'stickers' | 'gifts'
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const taRef = useRef(null);
  const typingDebounce = useRef(null);

  useEffect(() => {
    if (taRef.current) {
      taRef.current.style.height = 'auto';
      taRef.current.style.height = Math.min(200, taRef.current.scrollHeight) + 'px';
    }
  }, [text]);

  function handleSendText() {
    const t = text.trim();
    if (!t) return;
    onSend({ type: 'text', content: t });
    setText('');
    onTyping(false);
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  }

  function handleChange(e) {
    setText(e.target.value);
    onTyping(true);
    clearTimeout(typingDebounce.current);
    typingDebounce.current = setTimeout(() => onTyping(false), 2000);
  }

  async function handleFile(file, asImage = false) {
    if (!file) return;
    setUploading(true);
    try {
      const r = await api.upload(file);
      onSend({
        type: asImage ? 'image' : 'file',
        content: '',
        fileUrl: r.url,
        fileName: r.name,
        fileSize: r.size
      });
    } catch (e) {
      alert('Не удалось загрузить файл: ' + e.message);
    } finally {
      setUploading(false);
      setShowAttach(false);
    }
  }

  function pickSticker(sticker) {
    onSend({ type: 'sticker', content: sticker });
    setShowPicker(null);
  }

  function pickGift(gift) {
    onGift(gift.id);
    setShowPicker(null);
  }

  return (
    <div className="composer">
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: 'none' }}
        onChange={e => handleFile(e.target.files?.[0])}
      />
      <input
        type="file"
        ref={imageInputRef}
        accept="image/*"
        style={{ display: 'none' }}
        onChange={e => handleFile(e.target.files?.[0], true)}
      />

      <button
        className="icon-btn"
        title="Прикрепить"
        onClick={() => { setShowAttach(o => !o); setShowPicker(null); }}
        disabled={uploading}
      >📎</button>

      {showAttach && (
        <div className="attach-popup">
          <button onClick={() => imageInputRef.current?.click()}>🖼 Фото</button>
          <button onClick={() => fileInputRef.current?.click()}>📁 Файл</button>
          <button onClick={() => { setShowAttach(false); setShowPicker('gifts'); }}>🎁 Подарок</button>
        </div>
      )}

      <textarea
        ref={taRef}
        value={text}
        rows={1}
        placeholder={uploading ? 'Загрузка...' : 'Написать сообщение...'}
        onChange={handleChange}
        onKeyDown={handleKey}
        disabled={uploading}
      />

      <button
        className="icon-btn"
        title="Стикеры"
        onClick={() => { setShowPicker(p => p === 'stickers' ? null : 'stickers'); setShowAttach(false); }}
      >😊</button>

      {showPicker && (
        <StickerGiftPicker
          mode={showPicker}
          onClose={() => setShowPicker(null)}
          onPickSticker={pickSticker}
          onPickGift={pickGift}
        />
      )}

      <button
        className="icon-btn"
        title="Отправить"
        onClick={handleSendText}
        disabled={!text.trim() || uploading}
        style={{ color: text.trim() ? 'var(--accent)' : undefined }}
      >➤</button>
    </div>
  );
}
