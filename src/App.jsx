import React, { useEffect, useState, useRef } from 'react';
import { IdCard, Users, Vote, AlertTriangle, X } from 'lucide-react';
import {
  socket,
  playerId,
  getSavedNickname,
  saveNickname,
  getSavedRoomCode,
  saveRoomCode
} from './socket.js';
import { playTerminalSound } from './constants.js';
import HomeScreen from './components/HomeScreen.jsx';
import WaitingLobby from './components/WaitingLobby.jsx';
import HeaderBar from './components/HeaderBar.jsx';
import WorldInfoModal from './components/WorldInfoModal.jsx';
import MyCardTab from './components/MyCardTab.jsx';
import PlayersTableTab from './components/PlayersTableTab.jsx';
import VotingPanel from './components/VotingPanel.jsx';
import SpecialCardModal from './components/SpecialCardModal.jsx';
import FinaleScreen from './components/FinaleScreen.jsx';

function getUrlInviteCode() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room') || '';
    return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  } catch {
    return '';
  }
}

export default function App() {
  const [connected, setConnected] = useState(socket.connected);
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [inviteCode, setInviteCode] = useState(getUrlInviteCode);
  const [activeTab, setActiveTab] = useState('my-card'); // my-card | table | voting
  const [worldModalOpen, setWorldModalOpen] = useState(false);
  const [pendingSpecialCard, setPendingSpecialCard] = useState(null);
  const [banner, setBanner] = useState(null);

  const shownRound1DossierRef = useRef('');
  const prevPhaseRef = useRef('');
  const prevTurnKeyRef = useRef('');

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      const savedCode = getSavedRoomCode();
      const urlCode = getUrlInviteCode();
      // If user has an active saved session (and didn't open a different room invite), resume automatically
      if (!urlCode || urlCode === savedCode) {
        socket.emit('session:resume', {
          playerId,
          roomCode: urlCode || savedCode
        });
      }
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onRoomState = (nextRoom) => {
      setRoom(nextRoom);
      setLoading(false);
      setError('');
      saveRoomCode(nextRoom.code);

      // Sync ?room=CODE in browser URL so refresh / native share always keeps the room link
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.get('room') !== nextRoom.code) {
          url.searchParams.set('room', nextRoom.code);
          window.history.replaceState({}, '', url.toString());
        }
      } catch {
        // ignore URL errors
      }

      // Auto-open World Info Dossier once at the start of a new game
      const gameKey = `${nextRoom.code}_${nextRoom.catastrophe?.id || ''}`;
      if (
        nextRoom.phase === 'discussion' &&
        nextRoom.round === 1 &&
        nextRoom.catastrophe &&
        shownRound1DossierRef.current !== gameKey
      ) {
        shownRound1DossierRef.current = gameKey;
        setWorldModalOpen(true);
        setActiveTab('my-card');
      }

      // Notify player with beep when their 1-minute turn begins
      const turnKey = `${nextRoom.round}_${nextRoom.turn?.currentPlayerId || ''}`;
      if (
        nextRoom.phase === 'discussion' &&
        nextRoom.turn?.isMyTurn &&
        !nextRoom.turn?.allDone &&
        prevTurnKeyRef.current !== turnKey
      ) {
        prevTurnKeyRef.current = turnKey;
        playTerminalSound('reveal');
      }

      // Switch attention when voting starts
      if (nextRoom.phase === 'voting' && prevPhaseRef.current !== 'voting') {
        playTerminalSound('alarm');
        setActiveTab('voting');
      }
      prevPhaseRef.current = nextRoom.phase;
    };

    const onRoomLeft = () => {
      setRoom(null);
      saveRoomCode('');
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      } catch {
        // ignore
      }
      setInviteCode('');
    };

    const onRoomKicked = ({ message }) => {
      setRoom(null);
      saveRoomCode('');
      setError(message || 'Вас було виключено з кімнати.');
    };

    const onBanner = (payload) => {
      setBanner(payload);
      playTerminalSound(payload.type === 'special' ? 'reveal' : 'beep');
      setTimeout(() => {
        setBanner((curr) => (curr === payload ? null : curr));
      }, 5000);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.on('room:left', onRoomLeft);
    socket.on('room:kicked', onRoomKicked);
    socket.on('game:banner', onBanner);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('room:left', onRoomLeft);
      socket.off('room:kicked', onRoomKicked);
      socket.off('game:banner', onBanner);
    };
  }, []);

  const handleCreateRoom = (nickname) => {
    const clean = nickname.trim();
    if (clean.length < 2) {
      setError('Введіть нікнейм (мінімум 2 символи).');
      return;
    }
    saveNickname(clean);
    setLoading(true);
    setError('');
    socket.emit('room:create', { playerId, nickname: clean }, (res) => {
      setLoading(false);
      if (res?.error) setError(res.error);
    });
  };

  const handleJoinRoom = (code, nickname) => {
    const cleanNick = nickname.trim();
    const cleanCode = code.trim().toUpperCase();
    if (cleanNick.length < 2) {
      setError('Введіть нікнейм (мінімум 2 символи).');
      return;
    }
    if (cleanCode.length < 4) {
      setError('Введіть коректний код кімнати (4–6 символів).');
      return;
    }
    saveNickname(cleanNick);
    setLoading(true);
    setError('');
    socket.emit('room:join', { code: cleanCode, playerId, nickname: cleanNick }, (res) => {
      setLoading(false);
      if (res?.error) setError(res.error);
    });
  };

  const handleLeaveRoom = () => {
    socket.emit('room:leave', { playerId });
  };

  const handleUpdateSettings = (settings) => {
    if (!room) return;
    socket.emit('room:settings', { code: room.code, playerId, settings }, (res) => {
      if (res?.error) setError(res.error);
    });
  };

  const handleKickPlayer = (targetPlayerId) => {
    if (!room) return;
    socket.emit('room:kick', { code: room.code, playerId, targetPlayerId });
  };

  const handleAddBots = (count = 1) => {
    if (!room) return;
    socket.emit('bot:add', { code: room.code, playerId, count }, (res) => {
      if (res?.error) setError(res.error);
    });
  };

  const handleStartGame = () => {
    if (!room) return;
    setLoading(true);
    socket.emit('game:start', { code: room.code, playerId }, (res) => {
      setLoading(false);
      if (res?.error) setError(res.error);
    });
  };

  const handleRestartRoom = () => {
    if (!room) return;
    setLoading(true);
    socket.emit('game:restart', { code: room.code, playerId }, (res) => {
      setLoading(false);
      if (res?.error) setError(res.error);
    });
  };

  const handleTimerControl = (action) => {
    if (!room) return;
    socket.emit('timer:control', { code: room.code, playerId, action });
  };

  const handleRevealTrait = (traitKey) => {
    if (!room) return;
    playTerminalSound('reveal');
    socket.emit('card:reveal', { code: room.code, playerId, traitKey }, (res) => {
      if (res?.error) setError(res.error);
    });
  };

  const handleEndTurn = (forceByHost = false) => {
    if (!room) return;
    socket.emit('turn:end', { code: room.code, playerId, forceByHost }, (res) => {
      if (res?.error) setError(res.error);
    });
  };

  const handleShowSpecial = (cardId) => {
    if (!room) return;
    playTerminalSound('reveal');
    socket.emit('special:show', { code: room.code, playerId, cardId }, (res) => {
      if (res?.error) setError(res.error);
    });
  };

  const handleRequestActivateSpecial = (sc) => {
    if (!sc.targetType || sc.targetType === 'none') {
      socket.emit(
        'special:activate',
        { code: room.code, playerId, cardId: sc.id, targetPlayerId: null },
        (res) => {
          if (res?.error) setError(res.error);
        }
      );
    } else {
      setPendingSpecialCard(sc);
    }
  };

  const handleConfirmSpecial = (cardId, targetPlayerId) => {
    if (!room) return;
    setPendingSpecialCard(null);
    socket.emit(
      'special:activate',
      { code: room.code, playerId, cardId, targetPlayerId },
      (res) => {
        if (res?.error) setError(res.error);
      }
    );
  };

  const handleStartVoting = (force = false) => {
    if (!room) return;
    socket.emit('vote:start', { code: room.code, playerId, force }, (res) => {
      if (res?.error) setError(res.error);
    });
  };

  const handleCastVote = (targetPlayerId) => {
    if (!room) return;
    playTerminalSound('beep');
    socket.emit('vote:cast', { code: room.code, playerId, targetPlayerId }, (res) => {
      if (res?.error) setError(res.error);
    });
  };

  const handleForceFinishVoting = () => {
    if (!room) return;
    socket.emit('vote:finish', { code: room.code, playerId });
  };

  const me = room?.players?.find((p) => p.isMe) || null;
  const closedCount = me ? me.totalTraits - me.revealedCount : 0;
  const needsMyVote =
    room?.phase === 'voting' &&
    me?.alive &&
    room.voting?.eligibleVoters.includes(me.id) &&
    !room.voting?.myVoteTargetId;

  return (
    <div className="bunker-bg scanlines min-h-screen text-zinc-100">
      {/* Global Toast Banner */}
      {banner && (
        <div className="fixed top-3 inset-x-3 z-50 max-w-md mx-auto pointer-events-auto">
          <div
            className={`rounded-2xl p-3.5 border shadow-2xl flex items-start justify-between gap-3 ${
              banner.type === 'exile' || banner.type === 'tie'
                ? 'bg-red-950/95 border-red-500 text-red-100'
                : 'bg-zinc-900/95 border-amber-400 text-amber-100'
            }`}
          >
            <div className="min-w-0">
              <div className="font-mono-tech text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                {banner.title}
              </div>
              <div className="text-xs text-zinc-200 mt-0.5 leading-snug">{banner.subtitle}</div>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-zinc-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 1. Not in a room -> HomeScreen */}
      {!room && (
        <HomeScreen
          initialNickname={getSavedNickname()}
          inviteCode={inviteCode}
          connected={connected}
          loading={loading}
          error={error}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
        />
      )}

      {/* 2. Lobby Phase */}
      {room && room.phase === 'lobby' && (
        <WaitingLobby
          room={room}
          loading={loading}
          onUpdateSettings={handleUpdateSettings}
          onStartGame={handleStartGame}
          onLeaveRoom={handleLeaveRoom}
          onKickPlayer={handleKickPlayer}
          onAddBots={handleAddBots}
        />
      )}

      {/* 3. Finale Phase */}
      {room && room.phase === 'ended' && (
        <FinaleScreen
          room={room}
          loading={loading}
          onRestartRoom={handleRestartRoom}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {/* 4. Active Gameplay (Discussion / Voting) */}
      {room && (room.phase === 'discussion' || room.phase === 'voting') && (
        <div className="min-h-screen flex flex-col pb-24">
          <HeaderBar
            room={room}
            connected={connected}
            onOpenWorldModal={() => setWorldModalOpen(true)}
            onTimerControl={handleTimerControl}
            onEndTurn={handleEndTurn}
            onGoToVoting={() => setActiveTab('voting')}
            onLeaveRoom={handleLeaveRoom}
          />

          {/* Urgent Voting Callout if user is on another tab */}
          {room.phase === 'voting' && activeTab !== 'voting' && (
            <div className="max-w-3xl w-full mx-auto px-3 pt-3">
              <button
                type="button"
                onClick={() => setActiveTab('voting')}
                className="w-full rounded-xl bg-red-600/25 border border-red-500 px-3.5 py-2.5 flex items-center justify-between text-xs font-mono-tech text-red-200 animate-vote-pulse cursor-pointer"
              >
                <span className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                  ТРИВАЄ ТАЄМНЕ ГОЛОСУВАННЯ!
                </span>
                <span className="underline font-bold">Перейти &rarr;</span>
              </button>
            </div>
          )}

          {error && (
            <div className="max-w-3xl w-full mx-auto px-3 pt-3">
              <div className="rounded-xl bg-red-500/15 border border-red-500/40 px-3.5 py-2 flex items-center justify-between text-xs text-red-200">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => setError('')}
                  className="p-1 text-red-300 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <main className="flex-1 max-w-3xl w-full mx-auto px-3 py-4">
            {activeTab === 'my-card' && (
              <MyCardTab
                me={me}
                phase={room.phase}
                turn={room.turn}
                onRevealTrait={handleRevealTrait}
                onEndTurn={handleEndTurn}
                onShowSpecial={handleShowSpecial}
                onRequestActivateSpecial={handleRequestActivateSpecial}
              />
            )}

            {activeTab === 'table' && <PlayersTableTab room={room} />}

            {activeTab === 'voting' && (
              <VotingPanel
                room={room}
                me={me}
                onStartVoting={handleStartVoting}
                onCastVote={handleCastVote}
                onForceFinishVoting={handleForceFinishVoting}
              />
            )}
          </main>

          {/* Mobile-First Bottom Tab Navigation */}
          <nav className="fixed bottom-0 inset-x-0 z-40 bg-[#0b0e13]/95 backdrop-blur-md border-t border-zinc-800/90 px-2 py-2">
            <div className="max-w-lg mx-auto grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('my-card')}
                className={`py-2 px-2 rounded-xl flex flex-col items-center justify-center gap-1 font-mono-tech text-[11px] font-semibold transition cursor-pointer ${
                  activeTab === 'my-card'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                <div className="relative">
                  <IdCard className="w-5 h-5" />
                  {closedCount > 0 && (
                    <span className="absolute -top-1.5 -right-3 px-1 rounded bg-zinc-800 text-[9px] text-zinc-300">
                      {closedCount}
                    </span>
                  )}
                </div>
                <span>Моя картка</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('table')}
                className={`py-2 px-2 rounded-xl flex flex-col items-center justify-center gap-1 font-mono-tech text-[11px] font-semibold transition cursor-pointer ${
                  activeTab === 'table'
                    ? 'bg-lime-500/20 text-lime-300 border border-lime-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                <Users className="w-5 h-5" />
                <span>Стіл гравців</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('voting')}
                className={`py-2 px-2 rounded-xl flex flex-col items-center justify-center gap-1 font-mono-tech text-[11px] font-semibold transition cursor-pointer ${
                  activeTab === 'voting'
                    ? 'bg-red-500/25 text-red-300 border border-red-500/50'
                    : room.phase === 'voting'
                    ? 'bg-red-950/60 text-red-300 border border-red-500/40 animate-vote-pulse'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                <div className="relative">
                  <Vote className="w-5 h-5" />
                  {needsMyVote && (
                    <span className="absolute -top-1 -right-2 w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                  )}
                </div>
                <span>Голосування</span>
              </button>
            </div>
          </nav>

          {/* Modals */}
          <WorldInfoModal
            open={worldModalOpen}
            onClose={() => setWorldModalOpen(false)}
            catastrophe={room.catastrophe}
            bunker={room.bunker}
            settings={room.settings}
          />

          <SpecialCardModal
            card={pendingSpecialCard}
            players={room.players}
            meId={room.meId}
            onClose={() => setPendingSpecialCard(null)}
            onConfirm={handleConfirmSpecial}
          />
        </div>
      )}
    </div>
  );
}
