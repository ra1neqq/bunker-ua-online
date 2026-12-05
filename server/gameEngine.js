import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { generateDynamicSurvivalOutcome } from './survivalGenerator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const cardsPath = path.resolve(__dirname, '../cards.json');
const CARDS_DB = JSON.parse(fs.readFileSync(cardsPath, 'utf-8'));

export const TRAIT_KEYS = [
  'profession',
  'biology',
  'health',
  'physique',
  'hobby',
  'skill',
  'phobia',
  'baggage',
  'trait'
];

export const TRAIT_LABELS = {
  profession: 'Професія',
  biology: 'Біологія',
  health: "Здоров'я",
  physique: 'Статура',
  hobby: 'Хобі',
  skill: 'Навичка',
  phobia: 'Фобія',
  baggage: 'Багаж',
  trait: 'Риса / Факт'
};

const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BOT_NAMES = [
  '🤖 Бот Сталкер',
  '🤖 Бот Доктор',
  '🤖 Бот Механік',
  '🤖 Бот Сирена',
  '🤖 Бот Ворон',
  '🤖 Бот Кобра',
  '🤖 Бот Лисиця',
  '🤖 Бот Титан',
  '🤖 Бот Іскра',
  '🤖 Бот Сокіл'
];

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function uid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function pluralizeYears(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} рік`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} роки`;
  return `${n} років`;
}

function buildProfessionWithExp(profTitle, age = 28) {
  if (String(profTitle).toLowerCase().includes('стаж')) {
    return profTitle;
  }
  const maxExp = Math.max(0, (age || 28) - 18);
  if (maxExp <= 0) {
    return `${profTitle} (стаж: менше 1 року, стажер)`;
  }
  const years = Math.max(1, Math.min(35, Math.floor(Math.random() * maxExp) + 1));
  return `${profTitle} (стаж: ${pluralizeYears(years)})`;
}

function drawFromDeck(deck, fallbackArray) {
  if (deck && deck.length > 0) {
    return deck.pop();
  }
  const reshuffled = shuffle(fallbackArray);
  return reshuffled[0];
}

export const GAME_MODES = ['classic', 'hardcore', 'madness'];

export const CUSTOM_CARD_KEYS = [
  'professions',
  'biology',
  'health',
  'physique',
  'hobbies',
  'skills',
  'phobias',
  'baggage',
  'traits',
  'catastrophes',
  'bunkerFeatures'
];

function createEmptyCustomPack() {
  return {
    professions: [],
    biology: [],
    health: [],
    physique: [],
    hobbies: [],
    skills: [],
    phobias: [],
    baggage: [],
    traits: [],
    catastrophes: [],
    bunkerFeatures: []
  };
}

function countCustomPack(pack) {
  if (!pack) return 0;
  let sum = 0;
  for (const k of CUSTOM_CARD_KEYS) {
    if (Array.isArray(pack[k])) sum += pack[k].length;
  }
  return sum;
}

function prioritizePool(allItems, predicate, ratio = 1.0) {
  const matching = shuffle(allItems.filter(predicate));
  const rest = shuffle(allItems.filter((x) => !predicate(x)));
  if (matching.length === 0) return [...rest];
  if (ratio >= 1) {
    return [...rest, ...matching];
  }
  const topSize = Math.min(allItems.length, 24);
  const wantMatch = Math.min(matching.length, Math.round(topSize * ratio));
  const wantRest = Math.min(rest.length, topSize - wantMatch);
  const topWindow = shuffle([
    ...matching.slice(0, wantMatch),
    ...rest.slice(0, wantRest)
  ]);
  const leftover = shuffle([
    ...matching.slice(wantMatch),
    ...rest.slice(wantRest)
  ]);
  return [...leftover, ...topWindow];
}

function injectCustomIntoDeck(baseDeck, customItems, mode, topWindowSize) {
  if (!customItems || customItems.length === 0 || mode === 'off') {
    return baseDeck;
  }
  const cleanCustom = shuffle(customItems);
  if (mode === 'mix') {
    return shuffle([...baseDeck, ...cleanCustom]);
  }
  // 'priority': guarantee custom cards appear in the top `topWindowSize` drawn cards, randomly distributed among players
  const windowSize = Math.max(1, topWindowSize);
  const takeCustom = cleanCustom.slice(0, windowSize);
  const overflowCustom = cleanCustom.slice(windowSize);
  const neededFromBase = Math.max(0, windowSize - takeCustom.length);
  const topFromBase = neededFromBase > 0 ? baseDeck.slice(baseDeck.length - neededFromBase) : [];
  const remainingBase = neededFromBase > 0 ? baseDeck.slice(0, baseDeck.length - neededFromBase) : baseDeck;

  const firstDealPool = shuffle([...topFromBase, ...takeCustom]);
  const reservePool = shuffle([...remainingBase, ...overflowCustom]);
  return [...reservePool, ...firstDealPool];
}

export class GameManager {
  constructor({ onAutoChange } = {}) {
    /** @type {Map<string, object>} */
    this.rooms = new Map();
    this.onAutoChange = onAutoChange || null;
  }

  clearRoomTimer(room) {
    if (room && room._turnTimeout) {
      clearTimeout(room._turnTimeout);
      room._turnTimeout = null;
    }
  }

  generateRoomCode() {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      let code = '';
      for (let i = 0; i < 5; i += 1) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  }

  touchRoom(room) {
    room.lastActivityAt = Date.now();
    const anyConnected = room.players.some((p) => !p.isBot && p.connected);
    room.emptySince = anyConnected ? null : (room.emptySince || Date.now());
  }

  addLog(room, text, type = 'info') {
    room.logs.unshift({
      id: uid('log'),
      time: new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      type,
      text
    });
    if (room.logs.length > 80) {
      room.logs.length = 80;
    }
  }

  cleanupInactiveRooms() {
    const now = Date.now();
    let removed = 0;
    for (const [code, room] of this.rooms.entries()) {
      const inactiveTooLong = now - room.lastActivityAt > ROOM_TTL_MS;
      const emptyTooLong = room.emptySince && now - room.emptySince > ROOM_TTL_MS;
      const zeroPlayersTooLong = room.players.length === 0 && now - room.lastActivityAt > 10 * 60 * 1000;
      if (inactiveTooLong || emptyTooLong || zeroPlayersTooLong) {
        this.clearRoomTimer(room);
        this.rooms.delete(code);
        removed += 1;
      }
    }
    return removed;
  }

  findRoomByPlayerId(playerId) {
    if (!playerId) return null;
    for (const room of this.rooms.values()) {
      const player = room.players.find((p) => p.id === playerId);
      if (player) {
        return { room, player };
      }
    }
    return null;
  }

  sanitizeNickname(raw) {
    const clean = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 20);
    return clean;
  }

  ensureUniqueNickname(room, desiredNickname, playerId) {
    let candidate = desiredNickname;
    let suffix = 2;
    while (
      room.players.some(
        (p) => p.id !== playerId && p.nickname.toLowerCase() === candidate.toLowerCase()
      )
    ) {
      candidate = `${desiredNickname.slice(0, 16)} #${suffix}`;
      suffix += 1;
    }
    return candidate;
  }

  recalcAutoSlots(room) {
    if (room.phase === 'lobby' && room.settings.bunkerSlotsAuto) {
      const count = Math.max(4, room.players.length);
      room.settings.bunkerSlots = Math.max(1, Math.floor(count / 2));
    } else if (room.phase === 'lobby') {
      const maxAllowed = Math.max(1, Math.max(4, room.players.length) - 1);
      room.settings.bunkerSlots = Math.min(Math.max(1, room.settings.bunkerSlots), maxAllowed);
    }
  }

  createRoom({ playerId, nickname, socketId }) {
    const cleanNick = this.sanitizeNickname(nickname);
    if (cleanNick.length < 2) {
      return { error: 'Введіть нікнейм (мінімум 2 символи).' };
    }

    // Detach from any previous room first
    this.leaveRoom(playerId);

    const code = this.generateRoomCode();
    const now = Date.now();
    const room = {
      code,
      hostId: playerId,
      createdAt: now,
      lastActivityAt: now,
      emptySince: null,
      phase: 'lobby', // lobby | discussion | voting | ended
      round: 0,
      settings: {
        bunkerSlots: 2,
        bunkerSlotsAuto: true,
        discussionTimerSec: 60,
        gameMode: 'classic', // classic | hardcore | madness
        customCardsMode: 'priority' // priority | mix | off
      },
      customCards: createEmptyCustomPack(),
      timer: {
        running: false,
        endsAt: null,
        remainingMs: 60000,
        durationSec: 60
      },
      catastrophe: null,
      bunker: null,
      decks: null,
      turn: null,
      voting: null,
      lastVoteResult: null,
      survivalStatus: 'idle',
      survivalStep: '',
      survivalOutcome: null,
      players: [
        {
          id: playerId,
          nickname: cleanNick,
          socketId,
          connected: true,
          joinedAt: now,
          alive: true,
          exiledRound: null,
          voteShield: false,
          doubleVote: false,
          silencedForVote: false,
          bioAge: 28,
          cards: null,
          specialCards: []
        }
      ],
      logs: []
    };

    this.addLog(room, `Кімнату ${code} створено. Комендант лобі: ${cleanNick}.`, 'system');
    this.rooms.set(code, room);
    return { room };
  }

  joinRoom({ code, playerId, nickname, socketId }) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const room = this.rooms.get(cleanCode);
    if (!room) {
      return { error: `Кімнату з кодом «${cleanCode || '—'}» не знайдено або вона вже закрита.` };
    }

    // Check if player is already in this room (rejoin!)
    const existing = room.players.find((p) => p.id === playerId);
    if (existing) {
      existing.socketId = socketId;
      existing.connected = true;
      if (nickname && room.phase === 'lobby') {
        const cleanNick = this.sanitizeNickname(nickname);
        if (cleanNick.length >= 2) {
          existing.nickname = this.ensureUniqueNickname(room, cleanNick, playerId);
        }
      }
      this.touchRoom(room);
      return { room, rejoined: true };
    }

    const cleanNick = this.sanitizeNickname(nickname);
    if (cleanNick.length < 2) {
      return { error: 'Введіть нікнейм (мінімум 2 символи).' };
    }

    if (room.phase !== 'lobby') {
      return { error: 'Гра в цьому бункері вже розпочалася! Дочекайтеся завершення партії.' };
    }

    if (room.players.length >= 16) {
      return { error: 'Кімната заповнена (максимум 16 гравців).' };
    }

    // Leave any other room before joining
    this.leaveRoom(playerId);

    const uniqueNick = this.ensureUniqueNickname(room, cleanNick, playerId);
    room.players.push({
      id: playerId,
      nickname: uniqueNick,
      socketId,
      connected: true,
      joinedAt: Date.now(),
      alive: true,
      exiledRound: null,
      voteShield: false,
      doubleVote: false,
      silencedForVote: false,
      bioAge: 28,
      cards: null,
      specialCards: []
    });

    this.recalcAutoSlots(room);
    this.addLog(room, `${uniqueNick} приєднався до бункера.`, 'system');
    this.touchRoom(room);
    return { room };
  }

  reconnectPlayer({ playerId, socketId, preferredRoomCode }) {
    if (!playerId) return null;

    if (preferredRoomCode) {
      const code = String(preferredRoomCode).trim().toUpperCase();
      const preferredRoom = this.rooms.get(code);
      if (preferredRoom) {
        const p = preferredRoom.players.find((pl) => pl.id === playerId);
        if (p) {
          p.socketId = socketId;
          p.connected = true;
          this.touchRoom(preferredRoom);
          return preferredRoom;
        }
      }
    }

    const found = this.findRoomByPlayerId(playerId);
    if (!found) return null;

    const { room, player } = found;
    player.socketId = socketId;
    player.connected = true;
    this.touchRoom(room);
    return room;
  }

  disconnectSocket(socketId) {
    for (const room of this.rooms.values()) {
      const player = room.players.find((p) => p.socketId === socketId);
      if (player) {
        player.connected = false;
        this.touchRoom(room);
        return room;
      }
    }
    return null;
  }

  leaveRoom(playerId) {
    const found = this.findRoomByPlayerId(playerId);
    if (!found) return null;
    const { room, player } = found;

    if (room.phase === 'lobby') {
      room.players = room.players.filter((p) => p.id !== playerId);
      this.addLog(room, `${player.nickname} покинув лобі.`, 'system');
      const humanRemaining = room.players.filter((p) => !p.isBot);
      if (humanRemaining.length === 0) {
        this.rooms.delete(room.code);
        return null;
      }
      if (room.hostId === playerId) {
        const nextHost = humanRemaining.find((p) => p.connected) || humanRemaining[0];
        room.hostId = nextHost.id;
        this.addLog(room, `Новий хост кімнати: ${nextHost.nickname}.`, 'system');
      }
      this.recalcAutoSlots(room);
      this.touchRoom(room);
      return room;
    }

    // During active/ended game: if player explicitly clicks leave, remove them or mark exiled
    if (room.phase === 'ended') {
      room.players = room.players.filter((p) => p.id !== playerId);
      const humanRemaining = room.players.filter((p) => !p.isBot);
      if (humanRemaining.length === 0) {
        this.rooms.delete(room.code);
        return null;
      }
      if (room.hostId === playerId) {
        const nextHost = humanRemaining.find((p) => p.connected) || humanRemaining[0];
        room.hostId = nextHost.id;
      }
      this.touchRoom(room);
      return room;
    }

    // Mid-game voluntary exit -> mark exiled & remove from active list or keep as left
    player.connected = false;
    if (player.alive) {
      player.alive = false;
      player.exiledRound = room.round;
      this.addLog(room, `${player.nickname} добровільно покинув бункер.`, 'warning');
    }
    player.id = `left_${uid('ghost')}`;

    const realRemaining = room.players.filter((p) => !p.isBot && !p.id.startsWith('left_'));
    if (realRemaining.length === 0) {
      this.clearRoomTimer(room);
      this.rooms.delete(room.code);
      return null;
    }

    if (room.hostId === playerId) {
      const nextHost = realRemaining.find((p) => p.connected) || realRemaining[0];
      if (nextHost) {
        room.hostId = nextHost.id;
        this.addLog(room, `Повноваження хоста передано гравцю ${nextHost.nickname}.`, 'system');
      }
    }

    const ended = this.checkWinCondition(room);
    if (!ended && room.phase === 'discussion' && room.turn?.currentPlayerId === playerId) {
      this.advanceTurnInternal(room);
    }
    this.touchRoom(room);
    return room;
  }

  updateSettings({ code, playerId, settings }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) return { error: 'Тільки хост може змінювати налаштування.' };
    if (room.phase !== 'lobby') return { error: 'Налаштування можна змінювати лише в лобі.' };

    if (typeof settings.bunkerSlotsAuto === 'boolean') {
      room.settings.bunkerSlotsAuto = settings.bunkerSlotsAuto;
    }

    if (typeof settings.bunkerSlots === 'number' && Number.isFinite(settings.bunkerSlots)) {
      const maxSlots = Math.max(1, Math.max(4, room.players.length) - 1);
      room.settings.bunkerSlots = Math.min(Math.max(1, Math.round(settings.bunkerSlots)), maxSlots);
      if (settings.bunkerSlotsAuto !== true) {
        room.settings.bunkerSlotsAuto = false;
      }
    } else if (room.settings.bunkerSlotsAuto) {
      this.recalcAutoSlots(room);
    }

    if ([0, 60, 120].includes(Number(settings.discussionTimerSec))) {
      const sec = Number(settings.discussionTimerSec);
      room.settings.discussionTimerSec = sec;
      room.timer = {
        running: false,
        endsAt: null,
        remainingMs: sec * 1000,
        durationSec: sec
      };
    }

    if (GAME_MODES.includes(settings.gameMode)) {
      room.settings.gameMode = settings.gameMode;
    }

    if (['priority', 'mix', 'off'].includes(settings.customCardsMode)) {
      room.settings.customCardsMode = settings.customCardsMode;
    }

    this.touchRoom(room);
    return { room };
  }

  updateCustomCards({ code, playerId, customCards, customCardsMode }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) return { error: 'Лише хост може змінювати набір власних карток.' };
    if (room.phase !== 'lobby') return { error: 'Редагувати власні картки можна лише в лобі.' };

    if (['priority', 'mix', 'off'].includes(customCardsMode)) {
      room.settings.customCardsMode = customCardsMode;
    }

    if (customCards && typeof customCards === 'object') {
      const sanitized = createEmptyCustomPack();
      for (const key of CUSTOM_CARD_KEYS) {
        const rawArr = Array.isArray(customCards[key]) ? customCards[key] : [];
        const seen = new Set();
        for (const item of rawArr.slice(0, 100)) {
          if (key === 'catastrophes' && item && typeof item === 'object') {
            const title = String(item.title || '').trim().slice(0, 100);
            if (title.length < 2 || seen.has(title.toLowerCase())) continue;
            seen.add(title.toLowerCase());
            sanitized.catastrophes.push({
              id: `cust_cat_${sanitized.catastrophes.length + 1}`,
              title,
              description:
                String(item.description || '').trim().slice(0, 350) ||
                'Авторський сценарій глобальної катастрофи, створений хостом кімнати.',
              destruction: String(item.destruction || '92%').trim().slice(0, 12),
              duration: String(item.duration || '2 роки').trim().slice(0, 25)
            });
          } else {
            const text = String(typeof item === 'object' ? item?.text || item?.title || '' : item || '')
              .trim()
              .replace(/\s+/g, ' ')
              .slice(0, 180);
            if (text.length < 2 || seen.has(text.toLowerCase())) continue;
            seen.add(text.toLowerCase());

            if (key === 'catastrophes') {
              const parts = text.split('|').map((s) => s.trim());
              sanitized.catastrophes.push({
                id: `cust_cat_${sanitized.catastrophes.length + 1}`,
                title: parts[0],
                description:
                  parts[1] || 'Авторський сценарій глобальної катастрофи від хоста кімнати.',
                destruction: parts[2] || '92%',
                duration: parts[3] || '2 роки'
              });
            } else if (key === 'biology') {
              const ageMatch = text.match(/(\d{2})\s*(?:рок|рік|р\.)/i);
              const age = ageMatch ? Math.min(90, Math.max(18, Number(ageMatch[1]))) : 28;
              sanitized.biology.push({ text, age });
            } else {
              sanitized[key].push(text);
            }
          }
        }
      }
      room.customCards = sanitized;
    }

    this.touchRoom(room);
    return { room };
  }

  kickPlayer({ code, hostId, targetPlayerId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== hostId) return { error: 'Лише хост може видаляти гравців із лобі.' };
    if (room.phase !== 'lobby') return { error: 'Не можна кікнути гравця під час гри.' };
    if (hostId === targetPlayerId) return { error: 'Ви не можете видалити себе.' };

    const target = room.players.find((p) => p.id === targetPlayerId);
    if (!target) return { error: 'Гравця не знайдено.' };

    room.players = room.players.filter((p) => p.id !== targetPlayerId);
    this.recalcAutoSlots(room);
    this.addLog(room, `${target.nickname} був виключений із лобі хостом.`, 'warning');
    this.touchRoom(room);
    return { room, kickedSocketId: target.socketId };
  }

  addBots({ code, hostId, count = 1 }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== hostId) return { error: 'Лише хост може додавати тестових ботів.' };
    if (room.phase !== 'lobby') return { error: 'Ботів можна додавати лише в лобі.' };
    if (room.players.length >= 16) return { error: 'Кімната заповнена (максимум 16 гравців).' };

    const toAdd = Math.min(Math.max(1, Number(count) || 1), 16 - room.players.length);
    for (let i = 0; i < toAdd; i += 1) {
      const usedNames = new Set(room.players.map((p) => p.nickname));
      const baseName = BOT_NAMES.find((n) => !usedNames.has(n)) || `🤖 Бот #${room.players.length + 1}`;
      const uniqueNick = this.ensureUniqueNickname(room, baseName, '');
      room.players.push({
        id: uid('bot'),
        nickname: uniqueNick,
        socketId: null,
        connected: true,
        isBot: true,
        joinedAt: Date.now(),
        alive: true,
        exiledRound: null,
        voteShield: false,
        doubleVote: false,
        silencedForVote: false,
        bioAge: 28,
        cards: null,
        specialCards: []
      });
      this.addLog(room, `${uniqueNick} підключено для тестової гри.`, 'system');
    }

    this.recalcAutoSlots(room);
    this.touchRoom(room);
    return { room };
  }

  getTurnDurationMs(room) {
    if (process.env.TURN_DURATION_MS) {
      return Number(process.env.TURN_DURATION_MS);
    }
    if (room?.settings?.gameMode === 'hardcore') {
      return 45000;
    }
    return 60000;
  }

  startRoundTurns(room) {
    this.clearRoomTimer(room);
    const alive = room.players.filter((p) => p.alive);
    if (alive.length === 0) return;

    const shift = (room.round - 1) % alive.length;
    const rotated = [...alive.slice(shift), ...alive.slice(0, shift)].map((p) => p.id);

    room.turn = {
      order: rotated,
      currentIndex: 0,
      currentPlayerId: rotated[0],
      revealedBy: {},
      completedIds: [],
      allDone: false
    };

    const starter = room.players.find((p) => p.id === rotated[0]);
    if (starter) {
      this.addLog(
        room,
        `Черга Раунду ${room.round}: хід починає ${starter.nickname} (1 хвилина на відкриття 1 картки та виступ).`,
        'system'
      );
    }
    this.startCurrentTurnTimer(room);
  }

  startCurrentTurnTimer(room, customMs) {
    this.clearRoomTimer(room);
    if (room.phase !== 'discussion' || !room.turn || room.turn.allDone || !room.turn.currentPlayerId) {
      room.timer = {
        running: false,
        endsAt: null,
        remainingMs: 0,
        durationSec: 60
      };
      return;
    }

    const fullMs = this.getTurnDurationMs(room);
    const ms = typeof customMs === 'number' && customMs > 0 ? customMs : fullMs;

    room.timer = {
      running: true,
      endsAt: Date.now() + ms,
      remainingMs: ms,
      durationSec: Math.round(fullMs / 1000)
    };

    const code = room.code;
    const expectedRound = room.round;
    const expectedPlayerId = room.turn.currentPlayerId;

    room._turnTimeout = setTimeout(() => {
      this.handleTurnTimeout(code, expectedRound, expectedPlayerId);
    }, ms);
    room._turnTimeout.unref?.();
  }

  autoRevealForPlayer(room, player, reasonText) {
    if (!player || !player.cards) return null;
    const closedKeys = TRAIT_KEYS.filter((k) => !player.cards[k].revealed);
    if (closedKeys.length === 0) return null;

    const pickKey =
      room.round === 1 && closedKeys.includes('profession')
        ? 'profession'
        : closedKeys[Math.floor(Math.random() * closedKeys.length)];

    player.cards[pickKey].revealed = true;
    if (room.turn) {
      room.turn.revealedBy[player.id] = pickKey;
    }
    this.addLog(
      room,
      `${reasonText} У гравця ${player.nickname} автоматично відкрито «${TRAIT_LABELS[pickKey]}»: ${player.cards[pickKey].value}`,
      'reveal'
    );
    return pickKey;
  }

  handleTurnTimeout(code, expectedRound, expectedPlayerId) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'discussion' || room.round !== expectedRound) return;
    if (!room.turn || room.turn.currentPlayerId !== expectedPlayerId) return;

    const current = room.players.find((p) => p.id === expectedPlayerId);
    if (current && current.alive && !room.turn.revealedBy[current.id]) {
      this.autoRevealForPlayer(room, current, 'Час ходу (1 хв) вичерпано!');
    }

    this.advanceTurnInternal(room);
    this.touchRoom(room);
    if (this.onAutoChange) {
      this.onAutoChange(room);
    }
  }

  advanceTurnInternal(room) {
    this.clearRoomTimer(room);
    if (!room.turn) return;

    if (room.turn.currentPlayerId && !room.turn.completedIds.includes(room.turn.currentPlayerId)) {
      room.turn.completedIds.push(room.turn.currentPlayerId);
    }

    let nextIdx = room.turn.currentIndex + 1;
    let nextPlayer = null;
    while (nextIdx < room.turn.order.length) {
      const pid = room.turn.order[nextIdx];
      const candidate = room.players.find((p) => p.id === pid && p.alive);
      if (candidate) {
        nextPlayer = candidate;
        break;
      }
      nextIdx += 1;
    }

    if (nextPlayer) {
      room.turn.currentIndex = nextIdx;
      room.turn.currentPlayerId = nextPlayer.id;
      room.turn.allDone = false;
      this.addLog(
        room,
        `Слово переходить до гравця ${nextPlayer.nickname} (1 хвилина на відкриття 1 картки та аргументи).`,
        'system'
      );
      this.startCurrentTurnTimer(room);
    } else {
      room.turn.currentIndex = room.turn.order.length;
      room.turn.currentPlayerId = null;
      room.turn.allDone = true;
      room.timer = {
        running: false,
        endsAt: null,
        remainingMs: 0,
        durationSec: 60
      };
      this.addLog(
        room,
        `Усі живі кандидати відкрили по 1 картці в Раунді ${room.round}! Хост може розпочинати голосування.`,
        'vote'
      );
    }
  }

  endTurn({ code, playerId, forceByHost = false }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.phase !== 'discussion' || !room.turn || room.turn.allDone) {
      return { error: 'Усі ходи цього раунду вже завершено.' };
    }

    const isCurrent = room.turn.currentPlayerId === playerId;
    const isHost = room.hostId === playerId;
    if (!isCurrent && !(forceByHost && isHost)) {
      return { error: 'Зараз хід іншого гравця.' };
    }

    const currentPlayer = room.players.find((p) => p.id === room.turn.currentPlayerId);
    if (currentPlayer && currentPlayer.alive && currentPlayer.cards) {
      const hasClosed = TRAIT_KEYS.some((k) => !currentPlayer.cards[k].revealed);
      const alreadyRevealed = Boolean(room.turn.revealedBy[currentPlayer.id]);

      if (!alreadyRevealed && hasClosed) {
        if (!forceByHost) {
          return { error: 'Спочатку ви повинні відкрити свою 1 картку в цьому раунді!' };
        }
        this.autoRevealForPlayer(room, currentPlayer, 'Хост передав хід далі:');
      }
    }

    this.advanceTurnInternal(room);
    this.touchRoom(room);
    return { room };
  }

  controlTimer({ code, playerId, action }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) return { error: 'Тільки хост керує таймером.' };
    if (room.phase !== 'discussion' || !room.turn || room.turn.allDone) {
      return { error: 'Таймер ходу наразі не активний.' };
    }

    const now = Date.now();
    if (action === 'pause' && room.timer.running) {
      const rem = Math.max(1000, (room.timer.endsAt || now) - now);
      this.clearRoomTimer(room);
      room.timer.running = false;
      room.timer.endsAt = null;
      room.timer.remainingMs = rem;
    } else if (action === 'resume' && !room.timer.running) {
      const base = room.timer.remainingMs > 1000 ? room.timer.remainingMs : this.getTurnDurationMs(room);
      this.startCurrentTurnTimer(room, base);
    } else if (action === 'reset') {
      this.startCurrentTurnTimer(room, this.getTurnDurationMs(room));
    }

    this.touchRoom(room);
    return { room };
  }

  startGame({ code, playerId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) return { error: 'Тільки хост може розпочати гру.' };

    // Clean out any ghost entries if restarting
    room.players = room.players.filter((p) => !p.id.startsWith('left_'));

    if (room.players.length < 4) {
      return { error: `Для старту потрібно мінімум 4 гравці (зараз ${room.players.length}).` };
    }

    // Clamp bunker slots strictly between 1 and players.length - 1
    if (room.settings.bunkerSlotsAuto) {
      room.settings.bunkerSlots = Math.max(1, Math.floor(room.players.length / 2));
    } else {
      room.settings.bunkerSlots = Math.min(
        Math.max(1, room.settings.bunkerSlots),
        room.players.length - 1
      );
    }

    const mode = room.settings.gameMode || 'classic';
    const pCount = room.players.length;
    const cMode = room.settings.customCardsMode || 'priority';
    const cPack = room.customCards || createEmptyCustomPack();

    let baseCatastrophes = shuffle(CARDS_DB.catastrophes);
    let baseResources = shuffle(CARDS_DB.bunkerResources);
    let baseFeatures = shuffle(CARDS_DB.bunkerFeatures);
    let baseProfessions = shuffle(CARDS_DB.professions);
    let baseHealth = shuffle(CARDS_DB.health);
    let baseHobbies = shuffle(CARDS_DB.hobbies);
    let baseSkills = shuffle(CARDS_DB.skills);
    let basePhobias = shuffle(CARDS_DB.phobias);
    let baseBaggage = shuffle(CARDS_DB.baggage);
    let baseTraits = shuffle(CARDS_DB.traits);

    if (mode === 'hardcore') {
      baseCatastrophes = prioritizePool(
        CARDS_DB.catastrophes,
        (c) => parseInt(c.destruction, 10) >= 90,
        1.0
      );
      baseResources = prioritizePool(
        CARDS_DB.bunkerResources,
        (r) => /(економ|1600|1700|забит|без етикет|потребує|впритул|пошкоджен)/i.test(r),
        0.85
      );
      baseFeatures = prioritizePool(
        CARDS_DB.bunkerFeatures,
        (f) => /(протікає|заклинило|тріщин|сфальшовано|щурів|цвіл|нерівномірно|сирену|без ключа|струмом|гуде|постукування)/i.test(f),
        0.7
      );
      baseHealth = prioritizePool(
        CARDS_DB.health,
        (h) => !/(ідеально здоровий|повністю здоровий)/i.test(h),
        0.92
      );
      basePhobias = prioritizePool(
        CARDS_DB.phobias,
        (ph) => !/немає/i.test(ph),
        0.95
      );
    } else if (mode === 'madness') {
      baseProfessions = prioritizePool(
        CARDS_DB.professions,
        (pr) => /(таролог|астролог|уфолог|стендап|дегустатор|аніматор|тамада|похоронного|блогер|рієлтор|колектор|prompt|smm|вахтер|маршрутки|манікюру|ілюзіоніст|контрабандист|фальшивомонетник|черевомовець|покер|осбб|гомеопат)/i.test(pr),
        0.7
      );
      baseBaggage = prioritizePool(
        CARDS_DB.baggage,
        (bg) => /(качечка|ведмедик|1 000 000|презерватив|діда мороза|мівіна|візок|тхір|ворон|коньяк|сигарет|дистилятор|патефон|мейн-кун|покер|папуг|голуб)/i.test(bg),
        0.7
      );
      baseSkills = prioritizePool(
        CARDS_DB.skills,
        (sk) => /(спалити|свистить|блеф|імітує|фокус|кримінального|копіювати)/i.test(sk),
        0.55
      );
    }

    const featureCount = mode === 'madness' ? 4 : 3;
    const specialPerPlayer = mode === 'madness' ? 3 : 2;

    const decks = {
      catastrophes: injectCustomIntoDeck(baseCatastrophes, cPack.catastrophes, cMode, 1),
      bunkerLocations: shuffle(CARDS_DB.bunkerLocations),
      bunkerResources: baseResources,
      bunkerFeatures: injectCustomIntoDeck(baseFeatures, cPack.bunkerFeatures, cMode, featureCount),
      professions: injectCustomIntoDeck(baseProfessions, cPack.professions, cMode, pCount),
      biology: injectCustomIntoDeck(shuffle(CARDS_DB.biology), cPack.biology, cMode, pCount),
      health: injectCustomIntoDeck(baseHealth, cPack.health, cMode, pCount),
      physique: injectCustomIntoDeck(shuffle(CARDS_DB.physique), cPack.physique, cMode, pCount),
      hobbies: injectCustomIntoDeck(baseHobbies, cPack.hobbies, cMode, pCount),
      skills: injectCustomIntoDeck(baseSkills, cPack.skills, cMode, pCount),
      phobias: injectCustomIntoDeck(basePhobias, cPack.phobias, cMode, pCount),
      baggage: injectCustomIntoDeck(baseBaggage, cPack.baggage, cMode, pCount),
      traits: injectCustomIntoDeck(baseTraits, cPack.traits, cMode, pCount),
      specialCards: shuffle(CARDS_DB.specialCards)
    };
    room.decks = decks;

    const catastrophe = drawFromDeck(decks.catastrophes, CARDS_DB.catastrophes);
    const location = drawFromDeck(decks.bunkerLocations, CARDS_DB.bunkerLocations);
    const primaryResource = drawFromDeck(decks.bunkerResources, CARDS_DB.bunkerResources);
    const features = [];
    for (let f = 0; f < featureCount; f += 1) {
      features.push(drawFromDeck(decks.bunkerFeatures, CARDS_DB.bunkerFeatures));
    }

    room.catastrophe = { ...catastrophe };
    room.bunker = {
      area: location.area,
      title: location.title,
      resources: [primaryResource],
      features
    };

    for (const player of room.players) {
      const bioObj = drawFromDeck(decks.biology, CARDS_DB.biology);
      const rawProf = drawFromDeck(decks.professions, CARDS_DB.professions);
      const dealtSpecials = [];
      for (let s = 0; s < specialPerPlayer; s += 1) {
        dealtSpecials.push(drawFromDeck(decks.specialCards, CARDS_DB.specialCards));
      }

      player.alive = true;
      player.exiledRound = null;
      player.voteShield = false;
      player.doubleVote = false;
      player.silencedForVote = false;
      player.bioAge = bioObj.age || 28;
      player.cards = {
        profession: { value: buildProfessionWithExp(rawProf, bioObj.age), revealed: false },
        biology: { value: bioObj.text, revealed: false },
        health: { value: drawFromDeck(decks.health, CARDS_DB.health), revealed: false },
        physique: { value: drawFromDeck(decks.physique, CARDS_DB.physique), revealed: false },
        hobby: { value: drawFromDeck(decks.hobbies, CARDS_DB.hobbies), revealed: false },
        skill: { value: drawFromDeck(decks.skills, CARDS_DB.skills), revealed: false },
        phobia: { value: drawFromDeck(decks.phobias, CARDS_DB.phobias), revealed: false },
        baggage: { value: drawFromDeck(decks.baggage, CARDS_DB.baggage), revealed: false },
        trait: { value: drawFromDeck(decks.traits, CARDS_DB.traits), revealed: false }
      };
      player.specialCards = dealtSpecials.map((sc) => ({
        ...sc,
        revealed: false,
        used: false,
        resultNote: null
      }));
    }

    room.phase = 'discussion';
    room.round = 1;
    room.voting = null;
    room.lastVoteResult = null;
    room.survivalStatus = 'idle';
    room.survivalStep = '';
    room.survivalOutcome = null;
    room._survivalGenId = null;
    room.logs = [];

    this.addLog(
      room,
      `СИРЕНА ТРИВОГИ! Катастрофа: «${room.catastrophe.title}». Місць у бункері: ${room.settings.bunkerSlots} з ${room.players.length}. Раунд 1 розпочато!`,
      'alert'
    );
    this.startRoundTurns(room);
    this.touchRoom(room);
    return { room };
  }

  restartToLobby({ code, playerId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) {
      return { error: 'Лише хост кімнати може запустити нову гру.' };
    }

    this.clearRoomTimer(room);
    room.players = room.players.filter((p) => !p.id.startsWith('left_'));
    room.phase = 'lobby';
    room.round = 0;
    room.turn = null;
    room.voting = null;
    room.lastVoteResult = null;
    room.survivalStatus = 'idle';
    room.survivalStep = '';
    room.survivalOutcome = null;
    room._survivalGenId = null;
    room.catastrophe = null;
    room.bunker = null;
    room.decks = null;
    room.timer.running = false;
    room.timer.endsAt = null;

    for (const p of room.players) {
      p.alive = true;
      p.exiledRound = null;
      p.voteShield = false;
      p.doubleVote = false;
      p.silencedForVote = false;
      p.cards = null;
      p.specialCards = [];
    }

    this.recalcAutoSlots(room);
    this.addLog(room, 'Команда повернулася в лобі для підготовки нової партії!', 'system');
    this.touchRoom(room);
    return { room };
  }

  revealCard({ code, playerId, traitKey }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.phase !== 'discussion') {
      return { error: 'Відкривати картки можна лише під час своєї черги в раунді обговорення.' };
    }
    if (!TRAIT_KEYS.includes(traitKey)) {
      return { error: 'Невідома категорія характеристики.' };
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.cards) return { error: 'Гравця не знайдено.' };
    if (!player.alive) return { error: 'Вигнані гравці не можуть відкривати нові характеристики.' };

    if (room.turn) {
      if (room.turn.allDone) {
        return { error: 'У цьому раунді всі гравці вже відкрили свої картки! Час голосування.' };
      }
      if (room.turn.currentPlayerId !== playerId) {
        const curr = room.players.find((p) => p.id === room.turn.currentPlayerId);
        return {
          error: `Зараз черга гравця ${curr ? curr.nickname : 'іншого кандидата'}! Дочекайтеся свого ходу.`
        };
      }
      if (room.turn.revealedBy[playerId]) {
        return { error: 'Ви вже відкрили 1 картку в цьому раунді! Дозволено лише одну за раунд.' };
      }
    }

    const card = player.cards[traitKey];
    if (card.revealed) {
      return { error: 'Ця характеристика вже відкрита всім.' };
    }

    card.revealed = true;
    if (room.turn) {
      room.turn.revealedBy[playerId] = traitKey;
    }
    this.addLog(
      room,
      `${player.nickname} відкриває «${TRAIT_LABELS[traitKey]}»: ${card.value}`,
      'reveal'
    );
    this.touchRoom(room);
    return { room };
  }

  showSpecialCard({ code, playerId, cardId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.phase !== 'discussion' && room.phase !== 'voting') {
      return { error: 'Зараз не можна показувати спецкарти.' };
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player) return { error: 'Гравця не знайдено.' };
    if (!player.alive) return { error: 'Вигнані гравці не можуть використовувати спецкарти.' };

    const sc = player.specialCards.find((c) => c.id === cardId);
    if (!sc) return { error: 'Спецкарту не знайдено.' };
    if (sc.revealed) return { error: 'Цю спецкарту вже показано всім.' };

    sc.revealed = true;
    this.addLog(
      room,
      `${player.nickname} демонструє всім спецкарту «${sc.title}»: ${sc.description}`,
      'special'
    );
    this.touchRoom(room);
    return { room };
  }

  forceRevealHelper(target, preferredKey) {
    if (preferredKey && target.cards[preferredKey] && !target.cards[preferredKey].revealed) {
      target.cards[preferredKey].revealed = true;
      return { key: preferredKey, value: target.cards[preferredKey].value };
    }
    const closedKeys = TRAIT_KEYS.filter((k) => !target.cards[k].revealed);
    if (closedKeys.length === 0) return null;
    const picked = closedKeys[Math.floor(Math.random() * closedKeys.length)];
    target.cards[picked].revealed = true;
    return { key: picked, value: target.cards[picked].value };
  }

  activateSpecialCard({ code, playerId, cardId, targetPlayerId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.phase !== 'discussion' && room.phase !== 'voting') {
      return { error: 'Спецкарти можна активувати лише під час гри.' };
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player) return { error: 'Гравця не знайдено.' };
    if (!player.alive) return { error: 'Вигнані гравці не можуть активувати спецкарти.' };

    const sc = player.specialCards.find((c) => c.id === cardId);
    if (!sc) return { error: 'Спецкарту не знайдено.' };
    if (sc.used) return { error: 'Цю спецкарту вже використано.' };

    const alivePlayers = room.players.filter((p) => p.alive);
    const otherAlive = alivePlayers.filter((p) => p.id !== playerId);
    const exiledPlayers = room.players.filter((p) => !p.alive && p.cards);

    let target = null;
    if (sc.targetType === 'any_alive') {
      target = alivePlayers.find((p) => p.id === (targetPlayerId || playerId));
      if (!target) return { error: 'Оберіть живого гравця для застосування спецкарти.' };
    } else if (sc.targetType === 'other_alive') {
      target = otherAlive.find((p) => p.id === targetPlayerId);
      if (!target) return { error: 'Оберіть іншого живого гравця як ціль.' };
    } else if (sc.targetType === 'exiled_or_none') {
      if (exiledPlayers.length > 0 && targetPlayerId) {
        target = exiledPlayers.find((p) => p.id === targetPlayerId) || exiledPlayers[0];
      } else if (exiledPlayers.length > 0) {
        target = exiledPlayers[0];
      }
    }

    let summary = '';
    const decks = room.decks;

    switch (sc.effect) {
      case 'heal_target': {
        target.cards.health.value = 'Повністю здоровий (після екстреної меддопомоги)';
        summary = `${player.nickname} застосовує «${sc.title}» -> ${target.nickname} тепер повністю здоровий!`;
        break;
      }
      case 'cure_phobia': {
        target.cards.phobia.value = 'Немає фобій (подолав страх завдяки терапії)';
        summary = `${player.nickname} застосовує «${sc.title}» -> ${target.nickname} назавжди позбавляється фобії!`;
        break;
      }
      case 'reroll_profession': {
        const rawProf = drawFromDeck(decks.professions, CARDS_DB.professions);
        target.cards.profession.value = buildProfessionWithExp(rawProf, target.bioAge);
        summary = `${player.nickname} активує «${sc.title}» -> ${target.nickname} отримує нову професію${target.cards.profession.revealed ? `: ${target.cards.profession.value}` : ' (закрито)'}!`;
        break;
      }
      case 'reroll_health': {
        target.cards.health.value = drawFromDeck(decks.health, CARDS_DB.health);
        summary = `${player.nickname} активує «${sc.title}» -> стан здоров'я гравця ${target.nickname} змінено${target.cards.health.revealed ? `: ${target.cards.health.value}` : ''}!`;
        break;
      }
      case 'reroll_physique': {
        target.cards.physique.value = drawFromDeck(decks.physique, CARDS_DB.physique);
        summary = `${player.nickname} активує «${sc.title}» -> статура гравця ${target.nickname} змінена${target.cards.physique.revealed ? `: ${target.cards.physique.value}` : ''}!`;
        break;
      }
      case 'reroll_hobby': {
        target.cards.hobby.value = drawFromDeck(decks.hobbies, CARDS_DB.hobbies);
        summary = `${player.nickname} активує «${sc.title}» -> ${target.nickname} отримує нове хобі${target.cards.hobby.revealed ? `: ${target.cards.hobby.value}` : ''}!`;
        break;
      }
      case 'reroll_skill': {
        target.cards.skill.value = drawFromDeck(decks.skills, CARDS_DB.skills);
        summary = `${player.nickname} активує «${sc.title}» -> навичка гравця ${target.nickname} оновлена${target.cards.skill.revealed ? `: ${target.cards.skill.value}` : ''}!`;
        break;
      }
      case 'reroll_baggage': {
        target.cards.baggage.value = drawFromDeck(decks.baggage, CARDS_DB.baggage);
        summary = `${player.nickname} активує «${sc.title}» -> багаж гравця ${target.nickname} замінено на новий${target.cards.baggage.revealed ? `: ${target.cards.baggage.value}` : ''}!`;
        break;
      }
      case 'reroll_trait': {
        target.cards.trait.value = drawFromDeck(decks.traits, CARDS_DB.traits);
        summary = `${player.nickname} активує «${sc.title}» -> риса/факт гравця ${target.nickname} оновлена${target.cards.trait.revealed ? `: ${target.cards.trait.value}` : ''}!`;
        break;
      }
      case 'reroll_biology': {
        const bioObj = drawFromDeck(decks.biology, CARDS_DB.biology);
        target.bioAge = bioObj.age || 28;
        target.cards.biology.value = bioObj.text;
        summary = `${player.nickname} активує «${sc.title}» -> біологічні дані гравця ${target.nickname} змінено${target.cards.biology.revealed ? `: ${target.cards.biology.value}` : ''}!`;
        break;
      }
      case 'swap_baggage': {
        const tmp = player.cards.baggage.value;
        player.cards.baggage.value = target.cards.baggage.value;
        target.cards.baggage.value = tmp;
        summary = `${player.nickname} використовує «${sc.title}» та обмінюється багажем із гравцем ${target.nickname}!`;
        break;
      }
      case 'swap_profession': {
        const tmp = player.cards.profession.value;
        player.cards.profession.value = target.cards.profession.value;
        target.cards.profession.value = tmp;
        summary = `${player.nickname} використовує «${sc.title}» та обмінюється професіями з гравцем ${target.nickname}!`;
        break;
      }
      case 'swap_health': {
        const tmp = player.cards.health.value;
        player.cards.health.value = target.cards.health.value;
        target.cards.health.value = tmp;
        summary = `${player.nickname} використовує «${sc.title}» та міняється станом здоров'я з гравцем ${target.nickname}!`;
        break;
      }
      case 'swap_hobby': {
        const tmp = player.cards.hobby.value;
        player.cards.hobby.value = target.cards.hobby.value;
        target.cards.hobby.value = tmp;
        summary = `${player.nickname} використовує «${sc.title}» та міняється хобі з гравцем ${target.nickname}!`;
        break;
      }
      case 'swap_skill': {
        const tmp = player.cards.skill.value;
        player.cards.skill.value = target.cards.skill.value;
        target.cards.skill.value = tmp;
        summary = `${player.nickname} використовує «${sc.title}» та обмінюється навичками з гравцем ${target.nickname}!`;
        break;
      }
      case 'extra_baggage': {
        const extra = drawFromDeck(decks.baggage, CARDS_DB.baggage);
        player.cards.baggage.value = `${player.cards.baggage.value} + [Бонус: ${extra}]`;
        summary = `${player.nickname} активує «${sc.title}» і знаходить додатковий предмет у багаж!`;
        break;
      }
      case 'steal_exiled_baggage': {
        if (target && target.cards?.baggage) {
          const loot = target.cards.baggage.value;
          player.cards.baggage.value = `${player.cards.baggage.value} + [Трофей від ${target.nickname}: ${loot}]`;
          summary = `${player.nickname} використовує «${sc.title}» та забирає багаж вигнаного гравця ${target.nickname}!`;
        } else {
          const loot = drawFromDeck(decks.baggage, CARDS_DB.baggage);
          player.cards.baggage.value = `${player.cards.baggage.value} + [Трофей складу: ${loot}]`;
          summary = `${player.nickname} використовує «${sc.title}» та розкриває резервний ящик спорядження!`;
        }
        break;
      }
      case 'force_reveal_random':
      case 'force_reveal_health':
      case 'force_reveal_profession':
      case 'force_reveal_biology':
      case 'force_reveal_phobia':
      case 'force_reveal_trait':
      case 'force_reveal_skill':
      case 'force_reveal_physique': {
        const mapKey = {
          force_reveal_random: null,
          force_reveal_health: 'health',
          force_reveal_profession: 'profession',
          force_reveal_biology: 'biology',
          force_reveal_phobia: 'phobia',
          force_reveal_trait: 'trait',
          force_reveal_skill: 'skill',
          force_reveal_physique: 'physique'
        }[sc.effect];
        const rev = this.forceRevealHelper(target, mapKey);
        if (rev) {
          summary = `${player.nickname} застосовує «${sc.title}»! У гравця ${target.nickname} розкрито «${TRAIT_LABELS[rev.key]}»: ${rev.value}`;
        } else {
          summary = `${player.nickname} застосовує «${sc.title}» на ${target.nickname}, але всі його картки вже відкриті!`;
        }
        break;
      }
      case 'double_vote': {
        player.doubleVote = true;
        summary = `${player.nickname} активує «${sc.title}» — його голос у цьому раунді важить Х2!`;
        break;
      }
      case 'vote_shield': {
        target.voteShield = true;
        // If voting is currently in stage 1 and there are other candidates, remove target from candidates
        if (room.phase === 'voting' && room.voting && room.voting.stage === 1) {
          const remainingCandidates = room.voting.candidates.filter((id) => id !== target.id);
          if (remainingCandidates.length >= 1) {
            room.voting.candidates = remainingCandidates;
            for (const [voterId, votedTarget] of Object.entries(room.voting.votes)) {
              if (votedTarget === target.id) {
                delete room.voting.votes[voterId];
              }
            }
          }
        }
        summary = `${player.nickname} активує «${sc.title}» — ${target.nickname} отримує ІМУНІТЕТ на голосуванні!`;
        break;
      }
      case 'silence_vote': {
        target.silencedForVote = true;
        if (room.phase === 'voting' && room.voting) {
          const remainingVoters = room.voting.eligibleVoters.filter((id) => id !== target.id);
          if (remainingVoters.length >= 1) {
            room.voting.eligibleVoters = remainingVoters;
            delete room.voting.votes[target.id];
          }
        }
        summary = `${player.nickname} активує «${sc.title}» — ${target.nickname} позбавлений права голосу в цьому раунді!`;
        break;
      }
      case 'add_bunker_feature': {
        const feat = drawFromDeck(decks.bunkerFeatures, CARDS_DB.bunkerFeatures);
        room.bunker.features.push(feat);
        summary = `${player.nickname} активує «${sc.title}»! Відкрито новий відсік бункера: ${feat}`;
        break;
      }
      case 'add_bunker_resource': {
        const res = drawFromDeck(decks.bunkerResources, CARDS_DB.bunkerResources);
        room.bunker.resources.push(res);
        summary = `${player.nickname} активує «${sc.title}»! Знайдено додаткові ресурси: ${res}`;
        break;
      }
      case 'fix_bunker_feature': {
        const feat = drawFromDeck(decks.bunkerFeatures, CARDS_DB.bunkerFeatures);
        if (room.bunker.features.length > 0) {
          room.bunker.features[room.bunker.features.length - 1] = `[Модернізовано] ${feat}`;
        } else {
          room.bunker.features.push(`[Модернізовано] ${feat}`);
        }
        summary = `${player.nickname} проводить «${sc.title}»! Оновлена особливість бункера: ${feat}`;
        break;
      }
      case 'bunker_slot_plus': {
        const maxPossible = Math.max(1, alivePlayers.length - 1);
        if (room.settings.bunkerSlots < maxPossible) {
          room.settings.bunkerSlots += 1;
          summary = `${player.nickname} активує «${sc.title}»! Кількість місць у бункері збільшено до ${room.settings.bunkerSlots}!`;
        } else {
          const feat = drawFromDeck(decks.bunkerFeatures, CARDS_DB.bunkerFeatures);
          room.bunker.features.push(feat);
          summary = `${player.nickname} активує «${sc.title}»! Додатковий кубрик переобладнано під модуль: ${feat}`;
        }
        break;
      }
      case 'bunker_slot_minus': {
        if (room.settings.bunkerSlots > 1) {
          room.settings.bunkerSlots -= 1;
          summary = `${player.nickname} активує «${sc.title}»! Через аварію кількість місць у бункері зменшилася до ${room.settings.bunkerSlots}!`;
        } else {
          summary = `${player.nickname} активує «${sc.title}», але в бункері і так залишилося лише 1 місце!`;
        }
        break;
      }
      case 'new_catastrophe_intel': {
        const durations = ['8 місяців', '1 рік', '18 місяців', '2.5 роки', '4 роки', '5 років'];
        const filtered = durations.filter((d) => d !== room.catastrophe.duration);
        const nextDur = filtered[Math.floor(Math.random() * filtered.length)];
        room.catastrophe.duration = nextDur;
        summary = `${player.nickname} отримує «${sc.title}»! Новий розрахунковий термін ізоляції в бункері: ${nextDur}!`;
        break;
      }
      case 'public_announcement':
      default: {
        if (target) {
          summary = `ДИРЕКТИВА «${sc.title}» від ${player.nickname} щодо гравця ${target.nickname}: ${sc.description}`;
        } else {
          summary = `ДИРЕКТИВА «${sc.title}» від ${player.nickname}: ${sc.description}`;
        }
        break;
      }
    }

    sc.used = true;
    sc.revealed = true;
    sc.resultNote = summary;

    this.addLog(room, summary, 'special');

    // If silence_vote reduced eligibleVoters during active voting, check if all remaining already voted
    if (room.phase === 'voting' && room.voting) {
      const allVoted = room.voting.eligibleVoters.every((id) => Boolean(room.voting.votes[id]));
      if (allVoted && Object.keys(room.voting.votes).length > 0) {
        this.resolveVoting(room);
      }
    }

    this.touchRoom(room);
    return { room, notification: summary };
  }

  startVoting({ code, playerId, force = false }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) return { error: 'Тільки хост може розпочати голосування.' };
    if (room.phase !== 'discussion') return { error: 'Голосування вже триває або гра завершена.' };

    if (room.turn && !room.turn.allDone) {
      if (!force) {
        return { error: 'Спочатку всі живі гравці повинні по черзі відкрити свою 1 картку!' };
      }
      for (const pid of room.turn.order) {
        const pl = room.players.find((p) => p.id === pid && p.alive);
        if (pl && !room.turn.revealedBy[pl.id]) {
          this.autoRevealForPlayer(room, pl, 'Достроковий перехід до голосування:');
        }
      }
      room.turn.allDone = true;
      room.turn.currentPlayerId = null;
    }

    this.clearRoomTimer(room);

    const alive = room.players.filter((p) => p.alive);
    if (alive.length <= room.settings.bunkerSlots) {
      this.checkWinCondition(room);
      return { room };
    }

    let candidates = alive.filter((p) => !p.voteShield).map((p) => p.id);
    if (candidates.length === 0) {
      candidates = alive.map((p) => p.id);
    }

    let eligibleVoters = alive.filter((p) => !p.silencedForVote).map((p) => p.id);
    if (eligibleVoters.length === 0) {
      eligibleVoters = alive.map((p) => p.id);
    }

    room.phase = 'voting';
    room.timer.running = false;
    room.timer.endsAt = null;
    room.voting = {
      stage: 1,
      candidates,
      eligibleVoters,
      votes: {},
      startedAt: Date.now()
    };

    this.addLog(room, `РАУНД ${room.round}: Розпочато таємне голосування на виліт із бункера!`, 'vote');
    this.touchRoom(room);
    return { room };
  }

  castVote({ code, playerId, targetPlayerId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.phase !== 'voting' || !room.voting) {
      return { error: 'Голосування наразі не активне.' };
    }

    if (!room.voting.eligibleVoters.includes(playerId)) {
      return { error: 'Ви не маєте права голосу в цьому турі.' };
    }

    if (!room.voting.candidates.includes(targetPlayerId)) {
      return { error: 'Цього гравця не можна обрати кандидатом у поточному турі.' };
    }

    room.voting.votes[playerId] = targetPlayerId;
    this.touchRoom(room);

    const allVoted = room.voting.eligibleVoters.every((id) => Boolean(room.voting.votes[id]));
    if (allVoted) {
      this.resolveVoting(room);
    }

    return { room };
  }

  forceFinishVoting({ code, playerId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) return { error: 'Тільки хост може завершити голосування достроково.' };
    if (room.phase !== 'voting' || !room.voting) {
      return { error: 'Голосування не активне.' };
    }

    if (Object.keys(room.voting.votes).length === 0) {
      room.phase = 'discussion';
      room.voting = null;
      this.addLog(room, 'Голосування скасовано хостом (жодного голосу не подано).', 'warning');
      this.touchRoom(room);
      return { room };
    }

    this.resolveVoting(room);
    this.touchRoom(room);
    return { room };
  }

  resolveVoting(room) {
    const voting = room.voting;
    if (!voting) return;

    const counts = new Map();
    for (const candId of voting.candidates) {
      counts.set(candId, 0);
    }

    for (const [voterId, targetId] of Object.entries(voting.votes)) {
      if (!counts.has(targetId)) continue;
      const voter = room.players.find((p) => p.id === voterId);
      const weight = voting.stage === 1 && voter?.doubleVote ? 2 : 1;
      counts.set(targetId, counts.get(targetId) + weight);
    }

    const tally = Array.from(counts.entries())
      .map(([pid, count]) => {
        const pl = room.players.find((p) => p.id === pid);
        return { playerId: pid, nickname: pl ? pl.nickname : 'Невідомий', count };
      })
      .sort((a, b) => b.count - a.count);

    const maxVotes = tally.length > 0 ? tally[0].count : 0;
    const leaders = tally.filter((t) => t.count === maxVotes).map((t) => t.playerId);

    // Stage 1 TIE -> Automatic Stage 2 runoff ONLY between tied leaders!
    if (leaders.length > 1 && voting.stage === 1) {
      const leaderNames = tally
        .filter((t) => t.count === maxVotes)
        .map((t) => t.nickname)
        .join(', ');

      // Consume stage-1 vote modifiers before stage-2 runoff
      for (const p of room.players) {
        p.doubleVote = false;
        p.silencedForVote = false;
      }

      const aliveVoters = room.players.filter((p) => p.alive).map((p) => p.id);

      room.voting = {
        stage: 2,
        candidates: leaders,
        eligibleVoters: aliveVoters,
        votes: {},
        startedAt: Date.now(),
        previousTally: tally
      };

      room.lastVoteResult = {
        id: uid('vr'),
        round: room.round,
        stage: 1,
        isTieStage1: true,
        isRandomLot: false,
        exiledPlayerId: null,
        exiledNickname: null,
        tally,
        message: `НІЧИЯ (${maxVotes} гол.)! Автоматичний другий тур лише між лідерами: ${leaderNames}.`,
        timestamp: Date.now()
      };

      this.addLog(
        room,
        `НІЧИЯ у 1-му турі! Оголошено 2-й тур голосування виключно між лідерами: ${leaderNames}.`,
        'vote'
      );
      return;
    }

    // Either single winner OR Stage 2 tied again (resolve deadlock cleanly via bunker protocol lot)
    let exiledId = leaders[0];
    let isRandomLot = false;
    if (leaders.length > 1 && voting.stage >= 2) {
      isRandomLot = true;
      exiledId = leaders[Math.floor(Math.random() * leaders.length)];
    }

    const exiledPlayer = room.players.find((p) => p.id === exiledId);
    if (exiledPlayer) {
      exiledPlayer.alive = false;
      exiledPlayer.exiledRound = room.round;
    }

    // Clear round modifiers on all players
    for (const p of room.players) {
      p.voteShield = false;
      p.doubleVote = false;
      p.silencedForVote = false;
    }

    const msg = isRandomLot
      ? `Другий тур знову завершився нічиєю! Аварійний протокол термінала за жеребом між лідерами залишає за дверима бункера гравця ${exiledPlayer?.nickname}.`
      : `За рішенням більшості (${maxVotes} гол.) бункер покидає ${exiledPlayer?.nickname}!`;

    room.lastVoteResult = {
      id: uid('vr'),
      round: room.round,
      stage: voting.stage,
      isTieStage1: false,
      isRandomLot,
      exiledPlayerId: exiledPlayer?.id || null,
      exiledNickname: exiledPlayer?.nickname || null,
      tally,
      message: msg,
      timestamp: Date.now()
    };

    room.voting = null;
    this.addLog(room, msg, 'alert');

    const ended = this.checkWinCondition(room);
    if (!ended) {
      room.round += 1;
      room.phase = 'discussion';
      this.addLog(
        room,
        `Розпочато Раунд ${room.round}. Живих кандидатів: ${room.players.filter((p) => p.alive).length}, місць у бункері: ${room.settings.bunkerSlots}.`,
        'system'
      );
      this.startRoundTurns(room);
    }
  }

  triggerSurvivalGeneration(room) {
    const genId = uid('sgen');
    room._survivalGenId = genId;
    room.survivalStatus = 'generating';
    room.survivalStep = 'Збір усіх 9 характеристик кожного вижившого та умов бункера...';
    room.survivalOutcome = null;

    generateDynamicSurvivalOutcome(room, (stepMsg) => {
      const liveRoom = this.rooms.get(room.code);
      if (!liveRoom || liveRoom._survivalGenId !== genId || liveRoom.phase !== 'ended') return;
      liveRoom.survivalStep = stepMsg;
      if (this.onAutoChange) {
        this.onAutoChange(liveRoom);
      }
    })
      .then((outcome) => {
        const liveRoom = this.rooms.get(room.code);
        if (!liveRoom || liveRoom._survivalGenId !== genId || liveRoom.phase !== 'ended') return;
        liveRoom.survivalStatus = 'ready';
        liveRoom.survivalStep = '';
        liveRoom.survivalOutcome = outcome;
        this.addLog(
          liveRoom,
          `ВЕРДИКТ ШІ БУНКЕРА: ${outcome.verdictTitle} (Індекс виживання: ${outcome.chancePercent}%).`,
          'alert'
        );
        this.touchRoom(liveRoom);
        if (this.onAutoChange) {
          this.onAutoChange(liveRoom, { survivalReady: true });
        }
      })
      .catch((err) => {
        console.error('[Survival Generation Error]', err);
      });
  }

  regenerateSurvival({ code, playerId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) return { error: 'Лише хост може перезапустити симуляцію.' };
    if (room.phase !== 'ended') return { error: 'Гра ще не завершена.' };
    if (room.survivalStatus === 'generating') return { error: 'Генерація вже триває...' };

    this.triggerSurvivalGeneration(room);
    this.touchRoom(room);
    return { room };
  }

  checkWinCondition(room) {
    if (room.phase === 'lobby' || room.phase === 'ended') return false;
    const alivePlayers = room.players.filter((p) => p.alive);
    if (alivePlayers.length <= room.settings.bunkerSlots) {
      this.clearRoomTimer(room);
      room.phase = 'ended';
      room.voting = null;
      room.timer.running = false;
      room.timer.endsAt = null;
      if (room.turn) {
        room.turn.allDone = true;
        room.turn.currentPlayerId = null;
      }

      // Reveal ALL cards of survivors (and also expose exiled players' full dossier for finale summary!)
      for (const p of room.players) {
        if (p.cards) {
          for (const key of TRAIT_KEYS) {
            p.cards[key].revealed = true;
          }
        }
        if (p.specialCards) {
          for (const sc of p.specialCards) {
            sc.revealed = true;
          }
        }
      }

      const survivorNames = alivePlayers.map((p) => p.nickname).join(', ');
      this.addLog(
        room,
        `ГЕРМОДВЕРІ ЗАЧИНЕНО! До бункера увійшли: ${survivorNames}. Запущено моделювання подальшої долі бункера...`,
        'alert'
      );

      this.triggerSurvivalGeneration(room);
      return true;
    }
    return false;
  }

  serializeForPlayer(room, viewerId) {
    const isEnded = room.phase === 'ended';

    const serializedPlayers = room.players.map((p) => {
      const isMe = p.id === viewerId;
      let cardsView = null;

      if (p.cards) {
        cardsView = {};
        for (const key of TRAIT_KEYS) {
          const item = p.cards[key];
          const canSeeValue = isMe || isEnded || item.revealed;
          cardsView[key] = {
            revealed: item.revealed,
            value: canSeeValue ? item.value : null
          };
        }
      }

      const specialView = (p.specialCards || []).map((sc, idx) => {
        const canSee = isMe || isEnded || sc.revealed || sc.used;
        return canSee
          ? {
              id: sc.id,
              title: sc.title,
              description: sc.description,
              effect: sc.effect,
              targetType: sc.targetType,
              revealed: sc.revealed,
              used: sc.used,
              resultNote: sc.resultNote
            }
          : {
              id: `hidden_${idx}`,
              title: 'Секретна спецкарта дії',
              description: null,
              effect: null,
              targetType: null,
              revealed: false,
              used: false,
              resultNote: null
            };
      });

      const revealedCount = p.cards
        ? TRAIT_KEYS.filter((k) => p.cards[k].revealed).length
        : 0;

      return {
        id: p.id,
        nickname: p.nickname,
        isHost: p.id === room.hostId,
        isMe,
        isBot: Boolean(p.isBot),
        connected: p.connected,
        alive: p.alive,
        exiledRound: p.exiledRound,
        voteShield: p.voteShield,
        doubleVote: p.doubleVote,
        silencedForVote: p.silencedForVote,
        revealedCount,
        totalTraits: TRAIT_KEYS.length,
        cards: cardsView,
        specialCards: specialView
      };
    });

    let votingView = null;
    if (room.voting) {
      votingView = {
        stage: room.voting.stage,
        candidates: room.voting.candidates,
        eligibleVoters: room.voting.eligibleVoters,
        votedPlayerIds: Object.keys(room.voting.votes),
        myVoteTargetId: room.voting.votes[viewerId] || null,
        previousTally: room.voting.previousTally || null
      };
    }

    let turnView = null;
    if (room.turn) {
      const currPlayer = room.players.find((p) => p.id === room.turn.currentPlayerId);
      turnView = {
        order: room.turn.order,
        currentIndex: room.turn.currentIndex,
        currentPlayerId: room.turn.currentPlayerId,
        currentNickname: currPlayer ? currPlayer.nickname : null,
        isMyTurn: room.turn.currentPlayerId === viewerId,
        myRevealedTraitThisRound: room.turn.revealedBy[viewerId] || null,
        revealedPlayerIds: Object.keys(room.turn.revealedBy),
        completedIds: room.turn.completedIds,
        allDone: room.turn.allDone
      };
    }

    return {
      code: room.code,
      hostId: room.hostId,
      isHost: room.hostId === viewerId,
      meId: viewerId,
      phase: room.phase,
      round: room.round,
      settings: room.settings,
      customCardsCount:
        room.settings.customCardsMode === 'off' ? 0 : countCustomPack(room.customCards),
      customCardsTotalSaved: countCustomPack(room.customCards),
      customCards: room.hostId === viewerId ? room.customCards : null,
      timer: {
        ...room.timer,
        serverNow: Date.now()
      },
      turn: turnView,
      catastrophe: room.catastrophe,
      bunker: room.bunker,
      players: serializedPlayers,
      voting: votingView,
      lastVoteResult: room.lastVoteResult,
      survivalStatus: room.survivalStatus || 'idle',
      survivalStep: room.survivalStep || '',
      survivalOutcome: room.survivalOutcome,
      logs: room.logs
    };
  }
}
