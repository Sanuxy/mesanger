import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function StickerGiftPicker({ mode, onClose, onPickSticker, onPickGift }) {
  const [tab, setTab] = useState(mode);
  const [stickerPacks, setStickerPacks] = useState([]);
  const [gifts, setGifts] = useState([]);

  useEffect(() => {
    api.getStickers().then(setStickerPacks).catch(() => {});
    api.getGifts().then(setGifts).catch(() => {});
  }, []);

  // закрытие по клику снаружи
  useEffect(() => {
    function onClick(e) {
      if (!e.target.closest('.picker') && !e.target.closest('.icon-btn') && !e.target.closest('.attach-popup')) {
        onClose();
      }
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [onClose]);

  return (
    <div className="picker">
      <div className="picker-tabs">
        <button className={'picker-tab ' + (tab === 'stickers' ? 'active' : '')} onClick={() => setTab('stickers')}>
          😊 Стикеры
        </button>
        <button className={'picker-tab ' + (tab === 'gifts' ? 'active' : '')} onClick={() => setTab('gifts')}>
          🎁 Подарки
        </button>
      </div>
      <div className="picker-content">
        {tab === 'stickers' && (
          stickerPacks.map(pack => (
            <div key={pack.id} style={{ marginBottom: 16 }}>
              <div className="picker-pack-name">{pack.name}</div>
              <div className="sticker-grid">
                {pack.stickers.map((s, i) => (
                  <button key={i} onClick={() => onPickSticker(s)}>{s}</button>
                ))}
              </div>
            </div>
          ))
        )}
        {tab === 'gifts' && (
          <div className="gifts-grid">
            {gifts.map(g => (
              <button key={g.id} className="gift-card" onClick={() => onPickGift(g)}>
                <span className={`gift-rarity rarity-${g.rarity}`}>{g.rarity}</span>
                <div className="gift-emoji">{g.emoji}</div>
                <div className="gift-name">{g.name}</div>
                <div className="gift-price">★ {g.price}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
