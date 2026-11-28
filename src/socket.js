import { io } from 'socket.io-client';

const PLAYER_ID_KEY = 'bunker_ua_player_id';
const NICKNAME_KEY = 'bunker_ua_nickname';
const ROOM_CODE_KEY = 'bunker_ua_room_code';

function generatePlayerId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `plr_${crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `plr_${rand}`;
}

export function getOrCreatePlayerId() {
  try {
    let pid = localStorage.getItem(PLAYER_ID_KEY);
    if (!pid || pid.length < 6) {
      pid = generatePlayerId();
      localStorage.setItem(PLAYER_ID_KEY, pid);
    }
    return pid;
  } catch {
    return generatePlayerId();
  }
}

export function getSavedNickname() {
  try {
    return localStorage.getItem(NICKNAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveNickname(nickname) {
  try {
    localStorage.setItem(NICKNAME_KEY, nickname);
  } catch {
    // ignore storage errors
  }
}

export function getSavedRoomCode() {
  try {
    return localStorage.getItem(ROOM_CODE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveRoomCode(code) {
  try {
    if (code) {
      localStorage.setItem(ROOM_CODE_KEY, code.toUpperCase());
    } else {
      localStorage.removeItem(ROOM_CODE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export const playerId = getOrCreatePlayerId();

export const socket = io({
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 600,
  reconnectionDelayMax: 3500,
  timeout: 15000,
  auth: (cb) => {
    cb({
      playerId: getOrCreatePlayerId(),
      roomCode: getSavedRoomCode()
    });
  }
});

// Mobile screen wake-up handler: immediately verify connection & resume session
if (typeof document !== 'undefined') {
  const handleWakeUp = () => {
    if (document.visibilityState === 'visible') {
      if (!socket.connected) {
        socket.connect();
      } else {
        const savedCode = getSavedRoomCode();
        socket.emit('session:resume', {
          playerId: getOrCreatePlayerId(),
          roomCode: savedCode
        });
      }
    }
  };
  document.addEventListener('visibilitychange', handleWakeUp);
  window.addEventListener('online', handleWakeUp);
  window.addEventListener('pageshow', handleWakeUp);

  // Keep cloud free-tier container awake during long discussions
  setInterval(() => {
    if (getSavedRoomCode()) {
      fetch('/api/health').catch(() => {});
    }
  }, 8 * 60 * 1000);
}
