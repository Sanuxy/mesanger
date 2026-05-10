import React from 'react';
import { colorClass, initials } from '../utils.js';

export default function Avatar({ user, name, id, size = 48, src, online }) {
  const display = name || user?.displayName || user?.username || '?';
  const aId = id ?? user?.id;
  const sz = size === 32 ? 's-32' : size === 40 ? 's-40' : size === 72 ? 's-72' : '';
  const url = src || user?.avatar;
  return (
    <div className={`avatar ${sz} ${colorClass(aId)}`}>
      {url ? <img src={url} alt="" /> : initials(display)}
      {online && <span className="online-dot" />}
    </div>
  );
}
