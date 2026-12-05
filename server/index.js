import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { GameManager, TRAIT_KEYS } from './gameEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../dist');

const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.disable('x-powered-by');
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  },
  pingTimeout: 25000,
  pingInterval: 15000
});

const game = new GameManager({
  onAutoChange: (room, meta) => {
    broadcastRoomState(room);
    if (meta?.survivalReady && room.survivalOutcome) {
      io.to(room.code).emit('game:banner', {
        type: room.survivalOutcome.survived ? 'special' : 'exile',
        title: 'СИМУЛЯЦІЮ ЗАВЕРШЕНО!',
        subtitle: `${room.survivalOutcome.verdictTitle} (${room.survivalOutcome.chancePercent}%)`
      });
    }
    maybeRunCurrentBotTurn(room);
  }
});

// Periodic cleanup of empty or inactive rooms (> 2 hours)
setInterval(() => {
  const removed = game.cleanupInactiveRooms();
  if (removed > 0) {
    console.log(`[Bunker Cleanup] Видалено неактивних кімнат: ${removed}. Активних: ${game.rooms.size}`);
  }
}, 5 * 60 * 1000).unref();

// Healthcheck endpoint for Render / Koyeb / Railway / monitoring
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'bunker-ua-online',
    activeRooms: game.rooms.size,
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// Check room brief info for invite link preview
app.get('/api/room/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = game.rooms.get(code);
  if (!room) {
    return res.status(404).json({ exists: false });
  }
  return res.json({
    exists: true,
    code: room.code,
    phase: room.phase,
    playerCount: room.players.length
  });
});

// Broadcast individualized state to every connected player in a room
function broadcastRoomState(room) {
  if (!room) return;
  for (const player of room.players) {
    if (!player.isBot && player.connected && player.socketId) {
      const state = game.serializeForPlayer(room, player.id);
      io.to(player.socketId).emit('room:state', state);
    }
  }
}

function maybeRunCurrentBotTurn(room) {
  if (!room || room.phase !== 'discussion' || !room.turn || room.turn.allDone) return;
  const code = room.code;
  const targetRound = room.round;
  const targetIdx = room.turn.currentIndex;
  const currentId = room.turn.currentPlayerId;

  const bot = room.players.find((p) => p.id === currentId && p.isBot && p.alive);
  if (!bot) return;

  const lockKey = `${targetRound}_${targetIdx}_${bot.id}`;
  if (room._botTurnLock === lockKey) return;
  room._botTurnLock = lockKey;

  setTimeout(() => {
    const liveRoom = game.rooms.get(code);
    if (
      !liveRoom ||
      liveRoom.phase !== 'discussion' ||
      liveRoom.round !== targetRound ||
      liveRoom.turn?.currentPlayerId !== bot.id
    ) {
      return;
    }

    const liveBot = liveRoom.players.find((p) => p.id === bot.id && p.alive);
    if (!liveBot || !liveBot.cards) return;

    if (!liveRoom.turn.revealedBy[liveBot.id]) {
      const closedKeys = TRAIT_KEYS.filter((k) => !liveBot.cards[k].revealed);
      if (closedKeys.length > 0) {
        const pickKey =
          targetRound === 1 && closedKeys.includes('profession')
            ? 'profession'
            : closedKeys[Math.floor(Math.random() * closedKeys.length)];
        game.revealCard({ code, playerId: liveBot.id, traitKey: pickKey });
      }
    }

    if (targetRound >= 2 && Math.random() < 0.3) {
      const hiddenSc = (liveBot.specialCards || []).find((c) => !c.revealed && !c.used);
      if (hiddenSc) {
        game.showSpecialCard({ code, playerId: liveBot.id, cardId: hiddenSc.id });
      }
    }

    broadcastRoomState(liveRoom);

    // After short "speech" pause, bot finishes its turn and hands mic to next player
    setTimeout(() => {
      const r2 = game.rooms.get(code);
      if (!r2 || r2.phase !== 'discussion' || r2.turn?.currentPlayerId !== bot.id) return;
      const endRes = game.endTurn({ code, playerId: bot.id });
      if (!endRes.error) {
        broadcastRoomState(endRes.room);
        maybeRunCurrentBotTurn(endRes.room);
      }
    }, 1100).unref?.();
  }, 1200).unref?.();
}

function afterVoteResolutionCheck(room, prevStage) {
  if (!room) return;
  broadcastRoomState(room);
  if (room.voting?.stage === 2 && prevStage === 1) {
    io.to(room.code).emit('game:banner', {
      type: 'tie',
      title: 'НІЧИЯ! ДРУГИЙ ТУР ГОЛОСУВАННЯ',
      subtitle: room.lastVoteResult?.message || 'Переголосування лише між лідерами!'
    });
    scheduleBotVotes(room);
  } else if (!room.voting && room.lastVoteResult) {
    io.to(room.code).emit('game:banner', {
      type: 'exile',
      title: room.phase === 'ended' ? 'БУНКЕР ЗАГЕРМЕТИЗОВАНО!' : 'ПІДСУМКИ ГОЛОСУВАННЯ',
      subtitle: room.lastVoteResult.message
    });
    if (room.phase === 'discussion') {
      maybeRunCurrentBotTurn(room);
    }
  }
}

function scheduleBotVotes(room) {
  if (!room || room.phase !== 'voting' || !room.voting) return;
  const code = room.code;
  const targetRound = room.round;
  const targetStage = room.voting.stage;
  const botVoters = room.players.filter(
    (p) => p.isBot && p.alive && room.voting.eligibleVoters.includes(p.id)
  );

  botVoters.forEach((bot, idx) => {
    setTimeout(() => {
      const liveRoom = game.rooms.get(code);
      if (
        !liveRoom ||
        liveRoom.phase !== 'voting' ||
        !liveRoom.voting ||
        liveRoom.round !== targetRound ||
        liveRoom.voting.stage !== targetStage
      ) {
        return;
      }
      if (liveRoom.voting.votes[bot.id]) return;

      const cands = liveRoom.voting.candidates;
      if (!cands || cands.length === 0) return;

      const nonSelf = cands.filter((id) => id !== bot.id);
      const pool = nonSelf.length > 0 ? nonSelf : cands;
      const botTargets = pool.filter((id) => liveRoom.players.find((p) => p.id === id)?.isBot);
      const chosenPool = botTargets.length > 0 && Math.random() < 0.8 ? botTargets : pool;
      const targetPlayerId = chosenPool[Math.floor(Math.random() * chosenPool.length)];

      const prevStage = liveRoom.voting.stage;
      const res = game.castVote({ code, playerId: bot.id, targetPlayerId });
      if (!res.error) {
        afterVoteResolutionCheck(res.room, prevStage);
      }
    }, 1100 + idx * 650).unref?.();
  });
}

io.on('connection', (socket) => {
  const authPlayerId = String(socket.handshake.auth?.playerId || '').trim();
  const preferredRoomCode = String(socket.handshake.auth?.roomCode || '').trim();

  if (authPlayerId) {
    const rejoinedRoom = game.reconnectPlayer({
      playerId: authPlayerId,
      socketId: socket.id,
      preferredRoomCode
    });
    if (rejoinedRoom) {
      socket.join(rejoinedRoom.code);
      broadcastRoomState(rejoinedRoom);
    } else {
      socket.emit('session:none');
    }
  }

  socket.on('session:resume', ({ playerId, roomCode }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const room = game.reconnectPlayer({
      playerId: pid,
      socketId: socket.id,
      preferredRoomCode: roomCode
    });
    if (room) {
      socket.join(room.code);
      broadcastRoomState(room);
      ack?.({ ok: true, code: room.code });
    } else {
      ack?.({ ok: false });
    }
  });

  socket.on('room:create', ({ playerId, nickname }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    if (!pid) return ack?.({ error: 'Відсутній ідентифікатор гравця.' });

    const res = game.createRoom({ playerId: pid, nickname, socketId: socket.id });
    if (res.error) return ack?.({ error: res.error });

    socket.join(res.room.code);
    broadcastRoomState(res.room);
    return ack?.({ ok: true, code: res.room.code });
  });

  socket.on('room:join', ({ code, playerId, nickname }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    if (!pid) return ack?.({ error: 'Відсутній ідентифікатор гравця.' });

    const res = game.joinRoom({ code, playerId: pid, nickname, socketId: socket.id });
    if (res.error) return ack?.({ error: res.error });

    socket.join(res.room.code);
    broadcastRoomState(res.room);
    return ack?.({ ok: true, code: res.room.code, rejoined: Boolean(res.rejoined) });
  });

  socket.on('room:leave', ({ playerId }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const found = game.findRoomByPlayerId(pid);
    if (found) {
      socket.leave(found.room.code);
    }
    const updatedRoom = game.leaveRoom(pid);
    if (updatedRoom) {
      broadcastRoomState(updatedRoom);
      maybeRunCurrentBotTurn(updatedRoom);
    }
    socket.emit('room:left');
    ack?.({ ok: true });
  });

  socket.on('room:settings', ({ code, playerId, settings }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.updateSettings({ code, playerId: pid, settings: settings || {} });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    return ack?.({ ok: true });
  });

  socket.on('room:customCards', ({ code, playerId, customCards, customCardsMode }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.updateCustomCards({ code, playerId: pid, customCards, customCardsMode });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    return ack?.({ ok: true });
  });

  socket.on('room:kick', ({ code, playerId, targetPlayerId }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.kickPlayer({ code, hostId: pid, targetPlayerId });
    if (res.error) return ack?.({ error: res.error });

    if (res.kickedSocketId) {
      io.to(res.kickedSocketId).emit('room:kicked', {
        message: 'Хост виключив вас із лобі кімнати.'
      });
    }
    broadcastRoomState(res.room);
    return ack?.({ ok: true });
  });

  socket.on('bot:add', ({ code, playerId, count }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.addBots({ code, hostId: pid, count });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    return ack?.({ ok: true });
  });

  socket.on('game:start', ({ code, playerId }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.startGame({ code, playerId: pid });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    io.to(res.room.code).emit('game:banner', {
      type: 'start',
      title: `КАТАСТРОФА: ${res.room.catastrophe.title}`,
      subtitle: `Місць у бункері: ${res.room.settings.bunkerSlots} з ${res.room.players.length}`
    });
    maybeRunCurrentBotTurn(res.room);
    return ack?.({ ok: true });
  });

  socket.on('game:restart', ({ code, playerId }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.restartToLobby({ code, playerId: pid });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    return ack?.({ ok: true });
  });

  socket.on('survival:regenerate', ({ code, playerId }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.regenerateSurvival({ code, playerId: pid });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    return ack?.({ ok: true });
  });

  socket.on('timer:control', ({ code, playerId, action }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.controlTimer({ code, playerId: pid, action });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    return ack?.({ ok: true });
  });

  socket.on('card:reveal', ({ code, playerId, traitKey }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.revealCard({ code, playerId: pid, traitKey });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    return ack?.({ ok: true });
  });

  socket.on('turn:end', ({ code, playerId, forceByHost }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.endTurn({ code, playerId: pid, forceByHost: Boolean(forceByHost) });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    maybeRunCurrentBotTurn(res.room);
    return ack?.({ ok: true });
  });

  socket.on('special:show', ({ code, playerId, cardId }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.showSpecialCard({ code, playerId: pid, cardId });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    return ack?.({ ok: true });
  });

  socket.on('special:activate', ({ code, playerId, cardId, targetPlayerId }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.activateSpecialCard({ code, playerId: pid, cardId, targetPlayerId });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    if (res.notification) {
      io.to(res.room.code).emit('game:banner', {
        type: 'special',
        title: 'АКТИВОВАНО СПЕЦКАРТУ ДІЇ',
        subtitle: res.notification
      });
    }
    return ack?.({ ok: true });
  });

  socket.on('vote:start', ({ code, playerId, force }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const res = game.startVoting({ code, playerId: pid, force: Boolean(force) });
    if (res.error) return ack?.({ error: res.error });

    broadcastRoomState(res.room);
    scheduleBotVotes(res.room);
    return ack?.({ ok: true });
  });

  socket.on('vote:cast', ({ code, playerId, targetPlayerId }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const prevStage = game.rooms.get(code)?.voting?.stage;
    const res = game.castVote({ code, playerId: pid, targetPlayerId });
    if (res.error) return ack?.({ error: res.error });

    afterVoteResolutionCheck(res.room, prevStage);
    return ack?.({ ok: true });
  });

  socket.on('vote:finish', ({ code, playerId }, ack) => {
    const pid = String(playerId || authPlayerId || '').trim();
    const prevStage = game.rooms.get(code)?.voting?.stage;
    const res = game.forceFinishVoting({ code, playerId: pid });
    if (res.error) return ack?.({ error: res.error });

    afterVoteResolutionCheck(res.room, prevStage);
    return ack?.({ ok: true });
  });

  socket.on('disconnect', () => {
    const updatedRoom = game.disconnectSocket(socket.id);
    if (updatedRoom) {
      broadcastRoomState(updatedRoom);
    }
  });
});

// Serve static production frontend from dist/
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    return res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(200).send('Bunker API Server is running. Run `npm run build` to build the frontend.');
  });
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[BUNKER SERVER] Сервер запущено на http://0.0.0.0:${PORT}`);
});
