export function formatTime(unix) {
  if (!unix) return '';
  const d = new Date(unix * 1000);
  return d.toTimeString().slice(0, 5);
}

export function formatDate(unix) {
  if (!unix) return '';
  const d = new Date(unix * 1000);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();
  if (isToday) return formatTime(unix);
  if (isYesterday) return 'вчера';
  if (now.getFullYear() === d.getFullYear()) {
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  }
  return d.toLocaleDateString('ru-RU');
}

export function formatDayDivider(unix) {
  if (!unix) return '';
  const d = new Date(unix * 1000);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();
  if (isToday) return 'Сегодня';
  if (isYesterday) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: now.getFullYear() === d.getFullYear() ? undefined : 'numeric' });
}

export function formatLastSeen(unix) {
  if (!unix) return 'был(а) недавно';
  const diff = Math.floor(Date.now()/1000) - unix;
  if (diff < 60) return 'был(а) только что';
  if (diff < 3600) return `был(а) ${Math.floor(diff/60)} мин назад`;
  if (diff < 86400) return `был(а) сегодня в ${formatTime(unix)}`;
  if (diff < 86400*2) return `был(а) вчера в ${formatTime(unix)}`;
  return 'был(а) ' + formatDate(unix);
}

export function colorClass(id) {
  if (!id) return 'avatar-c1';
  return 'avatar-c' + (((Number(id) || 0) % 7) + 1);
}

export function initials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() || '?';
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function formatSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024*1024) return (bytes/1024).toFixed(1) + ' KB';
  return (bytes/(1024*1024)).toFixed(1) + ' MB';
}

export function lastMessagePreview(chat) {
  if (!chat.lastMessage && !chat.lastMessageType) return '';
  switch (chat.lastMessageType) {
    case 'image': return '🖼 Фото';
    case 'file': return '📎 Файл';
    case 'sticker': return chat.lastMessage || '🎨 Стикер';
    case 'gift': try { const g = JSON.parse(chat.lastMessage); return `🎁 Подарок: ${g.name}`; } catch { return '🎁 Подарок'; }
    case 'call': return '📞 Звонок';
    default: return chat.lastMessage || '';
  }
}
