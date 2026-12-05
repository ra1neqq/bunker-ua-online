import React, { useEffect, useState, useRef } from 'react';
import {
  Radiation,
  Clock,
  Pause,
  Play,
  RotateCcw,
  LogOut,
  WifiOff,
  Mic,
  ArrowRight,
  SkipForward,
  CheckCircle2,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { playTerminalSound } from '../constants.js';

export default function HeaderBar({
  room,
  connected,
  worldExpanded,
  onToggleWorldExpanded,
  onOpenWorldModal,
  onTimerControl,
  onEndTurn,
  onScrollToSection,
  onLeaveRoom
}) {
  const [displayMs, setDisplayMs] = useState(room.timer?.remainingMs || 0);
  const offsetRef = useRef(0);
  const warned10sRef = useRef('');

  useEffect(() => {
    if (room.timer?.serverNow) {
      offsetRef.current = room.timer.serverNow - Date.now();
    }
    if (!room.timer?.running) {
      setDisplayMs(room.timer?.remainingMs || 0);
    } else if (room.timer?.endsAt) {
      const rem = Math.max(0, room.timer.endsAt - (Date.now() + offsetRef.current));
      setDisplayMs(rem);
    }
  }, [room.timer]);

  useEffect(() => {
    if (!room.timer?.running || !room.timer?.endsAt) return undefined;
    const id = setInterval(() => {
      const nowServer = Date.now() + offsetRef.current;
      const rem = Math.max(0, room.timer.endsAt - nowServer);
      setDisplayMs(rem);
      const secLeft = Math.ceil(rem / 1000);
      const warnKey = `${room.round}_${room.turn?.currentPlayerId}`;
      if (secLeft === 10 && warned10sRef.current !== warnKey && room.turn?.isMyTurn) {
        warned10sRef.current = warnKey;
        playTerminalSound('alarm');
      }
    }, 250);
    return () => clearInterval(id);
  }, [room.timer, room.round, room.turn?.currentPlayerId, room.turn?.isMyTurn]);

  const aliveCount = room.players.filter((p) => p.alive).length;
  const totalSec = Math.ceil(displayMs / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');

  const turn = room.turn;
  const isTurnActive = room.phase === 'discussion' && turn && !turn.allDone;

  return (
    <header className="sticky top-0 z-40 bg-[#0b0e13]/95 backdrop-blur-md border-b border-zinc-800/90 px-3 py-2">
      <div className="max-w-7xl mx-auto space-y-2">
        {/* Row 1: Room info + Quick mobile jump anchors + World dossier + Leave */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 font-mono-tech text-xs font-bold text-amber-300">
              #{room.code}
            </span>
            {room.settings?.gameMode === 'hardcore' && (
              <span className="px-1.5 py-0.5 rounded bg-red-500/20 border border-red-500/40 font-mono-tech text-[10px] font-extrabold text-red-300 uppercase">
                ХАРДКОР
              </span>
            )}
            {room.settings?.gameMode === 'madness' && (
              <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-500/40 font-mono-tech text-[10px] font-extrabold text-fuchsia-300 uppercase">
                БЕЗУМСТВО
              </span>
            )}
            {room.customCardsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-lime-500/15 border border-lime-500/35 font-mono-tech text-[10px] font-bold text-lime-300">
                +{room.customCardsCount} своїх
              </span>
            )}
            <span className="font-mono-tech text-xs text-zinc-300">
              Р<strong className="text-zinc-100">{room.round}</strong>
            </span>
            <span className="text-zinc-700">|</span>
            <span className="font-mono-tech text-xs text-lime-400">
              ЖИВИХ: {aliveCount} <span className="text-zinc-500">/</span> МІСЦЬ: {room.settings.bunkerSlots}
            </span>
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            {/* Quick smooth scroll anchors on mobile */}
            <div className="flex lg:hidden items-center gap-1 mr-1">
              <button
                type="button"
                onClick={() => onScrollToSection('my-card-section')}
                className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono-tech text-amber-300 cursor-pointer"
              >
                Я
              </button>
              <button
                type="button"
                onClick={() => onScrollToSection('friends-section')}
                className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono-tech text-lime-300 cursor-pointer"
              >
                Стіл
              </button>
              <button
                type="button"
                onClick={() => onScrollToSection('voting-section')}
                className={`px-2 py-1 rounded border text-[10px] font-mono-tech cursor-pointer ${
                  room.phase === 'voting'
                    ? 'bg-red-600 border-red-400 text-white font-bold animate-pulse'
                    : 'bg-zinc-900 border-zinc-800 text-red-300'
                }`}
              >
                Голос
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleWorldExpanded}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 font-mono-tech text-[11px] font-semibold cursor-pointer"
            >
              <Radiation className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Катастрофа й Бункер</span>
              <span className="sm:hidden">Умови</span>
              {worldExpanded ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>

            {!connected && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-500/20 text-red-300 text-[10px] font-mono-tech">
                <WifiOff className="w-3 h-3" />
              </span>
            )}

            <button
              type="button"
              onClick={onLeaveRoom}
              title="Вийти з кімнати"
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Expanded Inline Catastrophe & Bunker Summary */}
        {worldExpanded && room.catastrophe && room.bunker && (
          <div className="rounded-xl bg-zinc-950/95 border border-amber-500/35 p-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center justify-between font-mono-tech text-[11px] text-red-300">
                <span className="uppercase font-bold">Катастрофа: {room.catastrophe.title}</span>
                <span>
                  Руйнування {room.catastrophe.destruction} • {room.catastrophe.duration}
                </span>
              </div>
              <p className="text-zinc-300 leading-relaxed">{room.catastrophe.description}</p>
            </div>
            <div className="space-y-1 border-t md:border-t-0 md:border-l border-zinc-800 pt-2 md:pt-0 md:pl-3">
              <div className="flex items-center justify-between font-mono-tech text-[11px] text-lime-300">
                <span className="uppercase font-bold">Бункер [{room.bunker.area}]</span>
                <button
                  type="button"
                  onClick={onOpenWorldModal}
                  className="underline text-amber-300 cursor-pointer"
                >
                  Повне вікно
                </button>
              </div>
              <div className="text-zinc-200 font-medium">{room.bunker.title}</div>
              <div className="text-zinc-400">
                <strong className="text-zinc-300">Запаси:</strong> {room.bunker.resources.join(' • ')}
              </div>
              <div className="text-zinc-400">
                <strong className="text-zinc-300">Оснащення:</strong> {room.bunker.features.join(' • ')}
              </div>
            </div>
          </div>
        )}

        {/* Row 2: Live Turn Speaker Queue + 1-Minute Timer */}
        {isTurnActive && (
          <div
            className={`rounded-xl px-3 py-1.5 border flex flex-wrap items-center justify-between gap-2 ${
              turn.isMyTurn
                ? 'bg-lime-500/15 border-lime-400/50'
                : 'bg-zinc-900/90 border-zinc-700/90'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Mic
                className={`w-4 h-4 shrink-0 ${
                  turn.isMyTurn ? 'text-lime-400 animate-pulse' : 'text-amber-400'
                }`}
              />
              <div className="text-xs font-bold text-zinc-100 truncate">
                {turn.isMyTurn ? (
                  <span className="text-lime-300">
                    ВАШ ХІД! {turn.myRevealedTraitThisRound ? 'Промова (картку відкрито ✓)' : 'Відкрийте 1 картку'}
                  </span>
                ) : (
                  <span>
                    Хід: <strong className="text-amber-300">{turn.currentNickname}</strong>{' '}
                    <span className="font-mono-tech text-[11px] text-zinc-400 font-normal">
                      ({Math.min(turn.currentIndex + 1, turn.order.length)}/{turn.order.length})
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <div
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono-tech text-xs font-bold ${
                  totalSec <= 10
                    ? 'bg-red-500/25 border-red-500 text-red-200 animate-pulse'
                    : 'bg-zinc-950/90 border-zinc-700 text-zinc-100'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {mm}:{ss}
                </span>

                {room.isHost && (
                  <div className="flex items-center gap-0.5 ml-1 pl-1 border-l border-zinc-700">
                    <button
                      type="button"
                      onClick={() => onTimerControl(room.timer.running ? 'pause' : 'resume')}
                      title={room.timer.running ? 'Пауза' : 'Продовжити'}
                      className="p-0.5 rounded hover:bg-zinc-800 text-zinc-300 cursor-pointer"
                    >
                      {room.timer.running ? (
                        <Pause className="w-3 h-3" />
                      ) : (
                        <Play className="w-3 h-3 text-lime-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onTimerControl('reset')}
                      title="Скинути хвилину"
                      className="p-0.5 rounded hover:bg-zinc-800 text-zinc-300 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              {turn.isMyTurn && turn.myRevealedTraitThisRound && (
                <button
                  type="button"
                  onClick={() => onEndTurn(false)}
                  className="px-2.5 py-1 rounded-lg bg-lime-500 hover:bg-lime-400 text-zinc-950 font-mono-tech text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  Передати хід
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}

              {room.isHost && !turn.isMyTurn && (
                <button
                  type="button"
                  onClick={() => onEndTurn(true)}
                  title="Передати хід наступному гравцю"
                  className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 font-mono-tech text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <SkipForward className="w-3 h-3" />
                  Скіп
                </button>
              )}
            </div>
          </div>
        )}

        {room.phase === 'discussion' && turn?.allDone && (
          <div className="rounded-xl px-3 py-1.5 bg-red-950/45 border border-red-500/40 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-mono-tech text-red-200">
              <CheckCircle2 className="w-4 h-4 text-lime-400 shrink-0" />
              Усі живі гравці відкрили по 1 картці в Раунді {room.round}! Час голосувати.
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
