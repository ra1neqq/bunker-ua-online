import React, { useEffect, useState, useRef } from 'react';
import { X } from 'lucide-react';
import {
  socket,
  playerId,
  getSavedNickname,
  saveNickname,
  getSavedRoomCode,
  saveRoomCode
} from './socket.js';
import {
  playTerminalSound,
  loadSavedCustomPack,
  saveCustomPackToStorage,
  loadSavedCustomMode,
  saveCustomModeToStorage,
  countCustomCardsInPack
} from './constants.js';
import HomeScreen from './components/HomeScreen.jsx';
import WaitingLobby from './components/WaitingLobby.jsx';
import CustomCardsModal from './components/CustomCardsModal.jsx';
import HeaderBar from './components/HeaderBar.jsx';
import WorldInfoModal from './components/WorldInfoModal.jsx';
import MyCardTab from './components/MyCardTab.jsx';
import PlayersTableTab from './components/PlayersTableTab.jsx';
import VotingPanel, { TerminalLogPanel } from './components/VotingPanel.jsx';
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
  const [worldExpanded, setWorldExpanded] = useState(true);
  const [worldModalOpen, setWorldModalOpen] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [pendingSpecialCard, setPendingSpecialCard] = useState(null);
  const [banner, setBanner] = useState(null);

  const shownRound1DossierRef = useRef('');
  const prevPhaseRef = useRef('');
  const prevTurnKeyRef = useRef('');

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      const savedCode = getSavedRoomCode();
      const urlCode = getUrlInviteCode();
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

      try {
        const url = new URL(window.location.href);
        if (url.searchParams.get('room') !== nextRoom.code) {
          url.searchParams.set('room', nextRoom.code);
          window.history.replaceState({}, '', url.toString());
        }
      } catch {
        // ignore URL errors
      }

      // Open World Info Modal once on Round 1 start
      const gameKey = `${nextRoom.code}_${nextRoom.catastrophe?.id || ''}`;
      if (
        nextRoom.phase === 'discussion' &&
        nextRoom.round === 1 &&
        nextRoom.catastrophe &&
        shownRound1DossierRef.current !== gameKey
      ) {
        shownRound1DossierRef.current = gameKey;
        setWorldExpanded(true);
        setWorldModalOpen(true);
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

      // Alert & scroll to voting section when voting begins
      if (nextRoom.phase === 'voting' && prevPhaseRef.current !== 'voting') {
        playTerminalSound('alarm');
        setTimeout(() => scrollToSection('voting-section'), 120);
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
      if (res?.error) {
        setError(res.error);
        return;
      }
      if (res?.ok && res?.code) {
        const savedPack = loadSavedCustomPack();
        if (countCustomCardsInPack(savedPack) > 0) {
          socket.emit('room:customCards', {
            code: res.code,
            playerId,
            customCards: savedPack,
            customCardsMode: loadSavedCustomMode()
          });
        }
      }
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

  const handleSaveCustomCards = (pack, mode) => {
    saveCustomPackToStorage(pack);
    saveCustomModeToStorage(mode);
    setCustomModalOpen(false);
    if (!room) return;
    socket.emit(
      'room:customCards',
      {
        code: room.code,
        playerId,
        customCards: pack,
        customCardsMode: mode
      },
      (res) => {
        if (res?.error) setError(res.error);
      }
    );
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

  const handleRegenerateSurvival = () => {
    if (!room) return;
    socket.emit('survival:regenerate', { code: room.code, playerId }, (res) => {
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
  const prioritizeVotingTop =
    room?.phase === 'voting' || Boolean(room?.turn?.allDone);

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
        <>
          <WaitingLobby
            room={room}
            loading={loading}
            onUpdateSettings={handleUpdateSettings}
            onOpenCustomCards={() => setCustomModalOpen(true)}
            onStartGame={handleStartGame}
            onLeaveRoom={handleLeaveRoom}
            onKickPlayer={handleKickPlayer}
            onAddBots={handleAddBots}
          />
          {room.isHost && (
            <CustomCardsModal
              open={customModalOpen}
              initialPack={room.customCards || loadSavedCustomPack()}
              initialMode={room.settings?.customCardsMode || loadSavedCustomMode()}
              onClose={() => setCustomModalOpen(false)}
              onSave={handleSaveCustomCards}
            />
          )}
        </>
      )}

      {/* 3. Finale Phase */}
      {room && room.phase === 'ended' && (
        <FinaleScreen
          room={room}
          loading={loading}
          onRestartRoom={handleRestartRoom}
          onRegenerateSurvival={handleRegenerateSurvival}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {/* 4. Active Gameplay — UNIFIED SINGLE-SCREEN DASHBOARD (No Tabs!) */}
      {room && (room.phase === 'discussion' || room.phase === 'voting') && (
        <div className="min-h-screen flex flex-col pb-10">
          <HeaderBar
            room={room}
            connected={connected}
            worldExpanded={worldExpanded}
            onToggleWorldExpanded={() => setWorldExpanded((v) => !v)}
            onOpenWorldModal={() => setWorldModalOpen(true)}
            onTimerControl={handleTimerControl}
            onEndTurn={handleEndTurn}
            onScrollToSection={scrollToSection}
            onLeaveRoom={handleLeaveRoom}
          />

          {error && (
            <div className="max-w-7xl w-full mx-auto px-3 pt-3">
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

          <main className="flex-1 max-w-7xl w-full mx-auto px-3 py-4 space-y-5">
            {/* When voting is active or all turns finished, elevate Voting Panel to the very top */}
            {prioritizeVotingTop && (
              <VotingPanel
                room={room}
                me={me}
                onStartVoting={handleStartVoting}
                onCastVote={handleCastVote}
                onForceFinishVoting={handleForceFinishVoting}
              />
            )}

            {/* Main Unified Split: My Card (Left) + Friends Table & Voting/Logs (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: My Personal Dossier (9 Traits + 2 Special Action Cards) */}
              <div className="lg:col-span-5">
                <MyCardTab
                  me={me}
                  phase={room.phase}
                  turn={room.turn}
                  turnDurationSec={room.timer?.durationSec || 60}
                  onRevealTrait={handleRevealTrait}
                  onEndTurn={handleEndTurn}
                  onShowSpecial={handleShowSpecial}
                  onRequestActivateSpecial={handleRequestActivateSpecial}
                />
              </div>

              {/* Right Column: Friends Table + Voting Control + Event Log */}
              <div className="lg:col-span-7 space-y-5">
                <PlayersTableTab room={room} />

                {!prioritizeVotingTop && (
                  <VotingPanel
                    room={room}
                    me={me}
                    onStartVoting={handleStartVoting}
                    onCastVote={handleCastVote}
                    onForceFinishVoting={handleForceFinishVoting}
                  />
                )}

                <TerminalLogPanel logs={room.logs} />
              </div>
            </div>
          </main>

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
