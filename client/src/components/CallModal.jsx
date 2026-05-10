import React, { useEffect, useRef, useState, useCallback } from 'react';
import Avatar from './Avatar.jsx';
import { getSocket } from '../socket.js';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:global.stun.twilio.com:3478' }
  ]
};

async function getMedia(callType) {
  const errors = [];
  const tries = callType === 'video'
    ? [
        { audio: true, video: { width: 640, height: 480 } },
        { audio: true, video: true },
        { audio: true, video: false } // фолбэк: видео занято — звоним голосом
      ]
    : [
        { audio: true, video: false }
      ];
  for (const constraints of tries) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (constraints.video === false && callType === 'video') {
        alert('Не удалось получить видео (возможно, камеру занял другой браузер). Звоним без видео.');
      }
      return stream;
    } catch (e) {
      console.warn('[call] getUserMedia failed for', constraints, e.name, e.message);
      errors.push(`${e.name}: ${e.message}`);
    }
  }
  throw new Error('Не удалось получить доступ к камере/микрофону:\n' + errors.join('\n'));
}

export default function CallModal({ user, incoming, outgoing, onAccept, onReject, onEnd }) {
  // Если incoming != null — отображаем экран входящего звонка (до принятия).
  // Если outgoing != null — активный звонок (исходящий или принятый).
  const isIncomingScreen = !!incoming && !outgoing;

  const [status, setStatus] = useState(isIncomingScreen ? 'incoming' : 'calling');
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const pcRef = useRef(null);
  const callStartRef = useRef(0);
  const timerRef = useRef(null);
  const socketRef = useRef(null);
  const pendingICE = useRef([]);

  const peerUser = incoming?.fromUser || outgoing?.user;
  const peerUserId = incoming?.fromUserId || outgoing?.user?.id;
  const callType = incoming?.callType || outgoing?.callType;
  const chatId = incoming?.chatId || outgoing?.chatId;
  const isInitiator = !!outgoing?.isInitiator;

  const cleanup = useCallback(() => {
    clearInterval(timerRef.current);
    timerRef.current = null;
    if (pcRef.current) { try { pcRef.current.close(); } catch {} pcRef.current = null; }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
    }
  }, []);

  const endCall = useCallback((notifyPeer = true) => {
    if (notifyPeer && peerUserId && socketRef.current) {
      const dur = callStartRef.current ? Math.floor((Date.now() - callStartRef.current) / 1000) : 0;
      socketRef.current.emit('call:end', { toUserId: peerUserId, chatId, durationSec: dur });
    }
    cleanup();
    onEnd?.();
  }, [peerUserId, chatId, cleanup, onEnd]);

  // Экран входящего: слушаем отмену со стороны звонящего
  useEffect(() => {
    if (!isIncomingScreen) return;
    const s = getSocket();
    socketRef.current = s;
    const onCallerEnd = () => { console.log('[call] caller hung up before accept'); onReject?.(); };
    s.on('call:end', onCallerEnd);
    return () => s.off('call:end', onCallerEnd);
  }, [isIncomingScreen, onReject]);

  // Активный звонок
  useEffect(() => {
    if (!outgoing) return;
    const s = getSocket();
    socketRef.current = s;
    let cancelled = false;

    async function start() {
      try {
        // Проверяем secure context (WebRTC требует HTTPS либо localhost)
        if (!window.isSecureContext) {
          alert('Звонки работают только по HTTPS или на localhost. Текущий адрес — небезопасный.');
          return endCall(true);
        }
        if (!navigator.mediaDevices?.getUserMedia) {
          alert('Браузер не поддерживает getUserMedia.');
          return endCall(true);
        }

        console.log('[call] requesting media for', callType, 'isInitiator=', isInitiator);
        const stream = await getMedia(callType);
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        const pc = new RTCPeerConnection(ICE_CONFIG);
        pcRef.current = pc;
        stream.getTracks().forEach(t => pc.addTrack(t, stream));

        pc.onicecandidate = (e) => {
          if (e.candidate) {
            console.log('[call] local ICE');
            s.emit('call:ice', { toUserId: peerUserId, candidate: e.candidate });
          }
        };
        pc.ontrack = (e) => {
          console.log('[call] remote track:', e.track.kind);
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = e.streams[0];
          }
          if (e.track.kind === 'video') setHasRemoteVideo(true);
        };
        pc.onconnectionstatechange = () => {
          console.log('[call] pc state:', pc.connectionState);
          if (pc.connectionState === 'connected') {
            setStatus('connected');
            if (!callStartRef.current) {
              callStartRef.current = Date.now();
              timerRef.current = setInterval(() => {
                setDuration(Math.floor((Date.now() - callStartRef.current) / 1000));
              }, 500);
            }
          }
          if (pc.connectionState === 'failed') {
            console.warn('[call] pc failed -> ending');
            alert('Соединение разорвано. Возможно нужен TURN-сервер для NAT-обхода.');
            endCall(true);
          }
        };
        pc.oniceconnectionstatechange = () => {
          console.log('[call] ICE state:', pc.iceConnectionState);
        };

        if (isInitiator) {
          setStatus('calling');
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: callType === 'video'
          });
          await pc.setLocalDescription(offer);
          console.log('[call] sending offer');
          s.emit('call:offer', { toUserId: peerUserId, offer, callType, chatId });
        } else {
          setStatus('connecting');
          console.log('[call] setting remote offer');
          await pc.setRemoteDescription(outgoing.remoteOffer);
          // Применить накопленные ICE
          for (const c of pendingICE.current) {
            try { await pc.addIceCandidate(c); } catch (e) { console.warn(e); }
          }
          pendingICE.current = [];
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          console.log('[call] sending answer');
          s.emit('call:answer', { toUserId: peerUserId, answer });
        }
      } catch (e) {
        console.error('[call] start error', e);
        alert('Не удалось начать звонок:\n' + e.message);
        endCall(true);
      }
    }

    function onAnswer({ fromUserId, answer }) {
      if (fromUserId !== peerUserId) return;
      console.log('[call] got answer');
      const pc = pcRef.current;
      if (pc && pc.signalingState !== 'closed') {
        pc.setRemoteDescription(answer)
          .then(async () => {
            for (const c of pendingICE.current) {
              try { await pc.addIceCandidate(c); } catch (e) { console.warn(e); }
            }
            pendingICE.current = [];
          })
          .catch(console.error);
      }
    }
    function onIce({ fromUserId, candidate }) {
      if (fromUserId !== peerUserId || !candidate) return;
      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        pc.addIceCandidate(candidate).catch(console.warn);
      } else {
        pendingICE.current.push(candidate);
      }
    }
    function onPeerEnd({ fromUserId }) {
      if (fromUserId !== peerUserId) return;
      console.log('[call] peer ended');
      cleanup();
      onEnd?.();
    }
    function onPeerReject({ fromUserId }) {
      if (fromUserId !== peerUserId) return;
      console.log('[call] peer rejected');
      alert('Звонок отклонён');
      cleanup();
      onEnd?.();
    }
    function onUnavailable() {
      alert('Пользователь не в сети');
      endCall(false);
    }

    s.on('call:answer', onAnswer);
    s.on('call:ice', onIce);
    s.on('call:end', onPeerEnd);
    s.on('call:reject', onPeerReject);
    s.on('call:unavailable', onUnavailable);

    start();

    return () => {
      cancelled = true;
      s.off('call:answer', onAnswer);
      s.off('call:ice', onIce);
      s.off('call:end', onPeerEnd);
      s.off('call:reject', onPeerReject);
      s.off('call:unavailable', onUnavailable);
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outgoing]);

  function toggleMute() {
    const tracks = localStreamRef.current?.getAudioTracks() || [];
    const next = !muted;
    tracks.forEach(t => t.enabled = !next);
    setMuted(next);
  }
  function toggleVideo() {
    const tracks = localStreamRef.current?.getVideoTracks() || [];
    const next = !videoOff;
    tracks.forEach(t => t.enabled = !next);
    setVideoOff(next);
  }

  // ---- Render ----
  if (isIncomingScreen) {
    return (
      <div className="call-modal">
        <div className="call-info">
          <div className="call-status">Входящий {incoming.callType === 'video' ? 'видео' : 'аудио'}-звонок</div>
          <Avatar user={incoming.fromUser} size={72} />
          <div className="call-name">{incoming.fromUser.displayName || incoming.fromUser.username}</div>
        </div>
        <div className="call-controls">
          <button className="call-btn reject" onClick={onReject} title="Отклонить">✕</button>
          <button className="call-btn accept" onClick={onAccept} title="Принять">📞</button>
        </div>
      </div>
    );
  }

  const min = Math.floor(duration / 60);
  const sec = duration % 60;
  const statusText = status === 'calling' ? 'Вызов...' :
                     status === 'connecting' ? 'Соединение...' :
                     status === 'connected' ? `${min}:${sec.toString().padStart(2,'0')}` : '';

  const showVideo = callType === 'video' && hasRemoteVideo && status === 'connected';

  return (
    <div className="call-modal">
      {callType === 'video' && (
        <>
          <video ref={remoteVideoRef} autoPlay playsInline style={{ display: showVideo ? 'block' : 'none' }} />
          <video ref={localVideoRef} autoPlay playsInline muted className="local-pip"
                 style={{ display: showVideo ? 'block' : 'none' }} />
        </>
      )}

      <div className="call-info">
        <div className="call-status">
          {callType === 'video' ? 'Видеозвонок' : 'Аудиозвонок'}
        </div>
        {!showVideo && peerUser && <Avatar user={peerUser} size={72} />}
        <div className="call-name">{peerUser?.displayName || peerUser?.username}</div>
        <div className="call-time">{statusText}</div>
      </div>

      <div className="call-controls">
        <button className={'call-btn toggle' + (muted ? ' off' : '')} onClick={toggleMute} title="Микрофон">
          {muted ? '🔇' : '🎤'}
        </button>
        <button className="call-btn reject" onClick={() => endCall(true)} title="Завершить">📵</button>
        {callType === 'video' && (
          <button className={'call-btn toggle' + (videoOff ? ' off' : '')} onClick={toggleVideo} title="Камера">
            {videoOff ? '📷' : '📹'}
          </button>
        )}
      </div>
    </div>
  );
}
