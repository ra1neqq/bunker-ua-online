import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const cardsPath = path.resolve(__dirname, '../cards.json');
const CARDS_DB = JSON.parse(fs.readFileSync(cardsPath, 'utf-8'));

export const TRAIT_KEYS = [
  'profession',
  'biology',
  'health',
  'hobby',
  'phobia',
  'baggage',
  'trait'
];

export const TRAIT_LABELS = {
  profession: 'Професія',
  biology: 'Біологія',
  health: "Здоров'я",
  hobby: 'Хобі',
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

export class GameManager {
  constructor() {
    /** @type {Map<string, object>} */
    this.rooms = new Map();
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
        discussionTimerSec: 60 // 0 | 60 | 120
      },
      timer: {
        running: false,
        endsAt: null,
        remainingMs: 60000,
        durationSec: 60
      },
      catastrophe: null,
      bunker: null,
      decks: null,
      voting: null,
      lastVoteResult: null,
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

    this.checkWinCondition(room);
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

  initRoundTimer(room) {
    const sec = room.settings.discussionTimerSec;
    if (sec > 0) {
      room.timer = {
        running: true,
        endsAt: Date.now() + sec * 1000,
        remainingMs: sec * 1000,
        durationSec: sec
      };
    } else {
      room.timer = {
        running: false,
        endsAt: null,
        remainingMs: 0,
        durationSec: 0
      };
    }
  }

  controlTimer({ code, playerId, action }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) return { error: 'Тільки хост керує таймером.' };
    if (room.settings.discussionTimerSec <= 0) {
      return { error: 'Таймер вимкнено в налаштуваннях.' };
    }

    const now = Date.now();
    if (action === 'pause' && room.timer.running) {
      const rem = Math.max(0, (room.timer.endsAt || now) - now);
      room.timer.running = false;
      room.timer.endsAt = null;
      room.timer.remainingMs = rem;
    } else if (action === 'resume' && !room.timer.running) {
      const base = room.timer.remainingMs > 1000 ? room.timer.remainingMs : room.timer.durationSec * 1000;
      room.timer.running = true;
      room.timer.remainingMs = base;
      room.timer.endsAt = now + base;
    } else if (action === 'reset') {
      const full = room.settings.discussionTimerSec * 1000;
      room.timer.running = true;
      room.timer.remainingMs = full;
      room.timer.endsAt = now + full;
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

    // Build shuffled decks with zero repeats across the match
    const decks = {
      catastrophes: shuffle(CARDS_DB.catastrophes),
      bunkerLocations: shuffle(CARDS_DB.bunkerLocations),
      bunkerResources: shuffle(CARDS_DB.bunkerResources),
      bunkerFeatures: shuffle(CARDS_DB.bunkerFeatures),
      professions: shuffle(CARDS_DB.professions),
      biology: shuffle(CARDS_DB.biology),
      health: shuffle(CARDS_DB.health),
      hobbies: shuffle(CARDS_DB.hobbies),
      phobias: shuffle(CARDS_DB.phobias),
      baggage: shuffle(CARDS_DB.baggage),
      traits: shuffle(CARDS_DB.traits),
      specialCards: shuffle(CARDS_DB.specialCards)
    };
    room.decks = decks;

    const catastrophe = drawFromDeck(decks.catastrophes, CARDS_DB.catastrophes);
    const location = drawFromDeck(decks.bunkerLocations, CARDS_DB.bunkerLocations);
    const primaryResource = drawFromDeck(decks.bunkerResources, CARDS_DB.bunkerResources);
    const features = [
      drawFromDeck(decks.bunkerFeatures, CARDS_DB.bunkerFeatures),
      drawFromDeck(decks.bunkerFeatures, CARDS_DB.bunkerFeatures),
      drawFromDeck(decks.bunkerFeatures, CARDS_DB.bunkerFeatures)
    ];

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
      const sc1 = drawFromDeck(decks.specialCards, CARDS_DB.specialCards);
      const sc2 = drawFromDeck(decks.specialCards, CARDS_DB.specialCards);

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
        hobby: { value: drawFromDeck(decks.hobbies, CARDS_DB.hobbies), revealed: false },
        phobia: { value: drawFromDeck(decks.phobias, CARDS_DB.phobias), revealed: false },
        baggage: { value: drawFromDeck(decks.baggage, CARDS_DB.baggage), revealed: false },
        trait: { value: drawFromDeck(decks.traits, CARDS_DB.traits), revealed: false }
      };
      player.specialCards = [sc1, sc2].map((sc) => ({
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
    room.logs = [];

    this.initRoundTimer(room);
    this.addLog(
      room,
      `СИРЕНА ТРИВОГИ! Катастрофа: «${room.catastrophe.title}». Місць у бункері: ${room.settings.bunkerSlots} з ${room.players.length}. Раунд 1 розпочато!`,
      'alert'
    );
    this.touchRoom(room);
    return { room };
  }

  restartToLobby({ code, playerId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) {
      return { error: 'Лише хост кімнати може запустити нову гру.' };
    }

    room.players = room.players.filter((p) => !p.id.startsWith('left_'));
    room.phase = 'lobby';
    room.round = 0;
    room.voting = null;
    room.lastVoteResult = null;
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
    if (room.phase !== 'discussion' && room.phase !== 'voting') {
      return { error: 'Зараз не можна відкривати картки.' };
    }
    if (!TRAIT_KEYS.includes(traitKey)) {
      return { error: 'Невідома категорія характеристики.' };
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.cards) return { error: 'Гравця не знайдено.' };
    if (!player.alive) return { error: 'Вигнані гравці не можуть відкривати нові характеристики.' };

    const card = player.cards[traitKey];
    if (card.revealed) {
      return { error: 'Ця характеристика вже відкрита всім.' };
    }

    card.revealed = true;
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
      case 'reroll_hobby': {
        target.cards.hobby.value = drawFromDeck(decks.hobbies, CARDS_DB.hobbies);
        summary = `${player.nickname} активує «${sc.title}» -> ${target.nickname} отримує нове хобі${target.cards.hobby.revealed ? `: ${target.cards.hobby.value}` : ''}!`;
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
      case 'force_reveal_trait': {
        const mapKey = {
          force_reveal_random: null,
          force_reveal_health: 'health',
          force_reveal_profession: 'profession',
          force_reveal_biology: 'biology',
          force_reveal_phobia: 'phobia',
          force_reveal_trait: 'trait'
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

  startVoting({ code, playerId }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Кімнату не знайдено.' };
    if (room.hostId !== playerId) return { error: 'Тільки хост може розпочати голосування.' };
    if (room.phase !== 'discussion') return { error: 'Голосування вже триває або гра завершена.' };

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
      this.initRoundTimer(room);
      this.addLog(
        room,
        `Розпочато Раунд ${room.round}. Живих кандидатів: ${room.players.filter((p) => p.alive).length}, місць у бункері: ${room.settings.bunkerSlots}.`,
        'system'
      );
    }
  }

  checkWinCondition(room) {
    if (room.phase === 'lobby' || room.phase === 'ended') return false;
    const alivePlayers = room.players.filter((p) => p.alive);
    if (alivePlayers.length <= room.settings.bunkerSlots) {
      room.phase = 'ended';
      room.voting = null;
      room.timer.running = false;
      room.timer.endsAt = null;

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
        `ГЕРМОДВЕРІ ЗАЧИНЕНО! Відбір завершено. До бункера увійшли: ${survivorNames}. Усі картки відкрито!`,
        'alert'
      );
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

    return {
      code: room.code,
      hostId: room.hostId,
      isHost: room.hostId === viewerId,
      meId: viewerId,
      phase: room.phase,
      round: room.round,
      settings: room.settings,
      timer: {
        ...room.timer,
        serverNow: Date.now()
      },
      catastrophe: room.catastrophe,
      bunker: room.bunker,
      players: serializedPlayers,
      voting: votingView,
      lastVoteResult: room.lastVoteResult,
      logs: room.logs
    };
  }
}
