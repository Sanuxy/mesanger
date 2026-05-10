import React from 'react';
import Avatar from './Avatar.jsx';
import { formatTime, formatSize } from '../utils.js';

function CallContent({ msg }) {
  let info = {};
  try { info = JSON.parse(msg.content || '{}'); } catch {}
  const dur = info.durationSec || 0;
  const min = Math.floor(dur / 60);
  const sec = dur % 60;
  return (
    <div className="message-call">
      <span style={{ fontSize: 18 }}>📞</span>
      <span>Звонок</span>
      {dur > 0 && <span>· {min}:{sec.toString().padStart(2,'0')}</span>}
    </div>
  );
}

function GiftContent({ msg }) {
  let gift = null;
  try { gift = JSON.parse(msg.content); } catch {}
  if (!gift) return <div>🎁 Подарок</div>;
  return (
    <div className="message-gift">
      <div className="message-gift-emoji">{gift.emoji}</div>
      <div className="message-gift-name">{gift.name}</div>
      <div className="message-gift-info">★ {gift.price}</div>
    </div>
  );
}

export default function Message({ msg, isOwn, showSender }) {
  const isSticker = msg.type === 'sticker';
  const isGift = msg.type === 'gift';
  const isImage = msg.type === 'image';
  const isFile = msg.type === 'file';
  const isCall = msg.type === 'call';
  const time = formatTime(msg.createdAt);

  // Стикеры — без бабла
  if (isSticker) {
    return (
      <div className={'message-row ' + (isOwn ? 'out' : 'in')}>
        <div className="sticker-only">
          <div className="message-sticker">{msg.content}</div>
          <div style={{ textAlign: 'right', fontSize: 11, color: 'var(--text-secondary)' }}>
            {time} {msg._local && <span style={{ opacity: 0.5 }}>отправляется...</span>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={'message-row ' + (isOwn ? 'out' : 'in')}>
      <div className={'message-bubble ' + (isOwn ? 'out' : 'in')}>
        {showSender && !isOwn && (
          <div className="message-sender">{msg.senderDisplayName || msg.senderUsername}</div>
        )}
        {isImage && msg.fileUrl && (
          <img className="message-image" src={msg.fileUrl} alt="" onClick={() => window.open(msg.fileUrl, '_blank')} />
        )}
        {isFile && msg.fileUrl && (
          <a className="message-file" href={msg.fileUrl} target="_blank" rel="noopener noreferrer" download={msg.fileName}>
            <div className="message-file-icon">📎</div>
            <div>
              <div className="message-file-name">{msg.fileName || 'Файл'}</div>
              <div className="message-file-size">{formatSize(msg.fileSize)}</div>
            </div>
          </a>
        )}
        {isGift && <GiftContent msg={msg} />}
        {isCall && <CallContent msg={msg} />}
        {msg.content && msg.type === 'text' && <div className="message-text">{msg.content}</div>}
        {(msg.content && (isImage || isFile) && msg.type !== 'text') && msg.content !== msg.fileUrl && (
          <div className="message-text" style={{ marginTop: 4 }}>{msg.content}</div>
        )}
        <div className="message-meta">
          {time}
          {msg._local && <span style={{ marginLeft: 4 }}>⏳</span>}
          {!msg._local && isOwn && <span style={{ marginLeft: 4 }}>✓</span>}
        </div>
      </div>
    </div>
  );
}
