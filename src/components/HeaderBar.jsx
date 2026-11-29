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
  CheckCircle2
} from 'lucide-react';
import { playTerminalSound } from '../constants.js';

export default function HeaderBar({
  room,
  connected,
  onOpenWorldModal,
  onTimerControl,
  onEndTurn,
  onGoToVoting,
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
    <header className="sticky top-0 z-40 bg-[#0b0e13]/95 backdrop-blur-md border-b border-zinc-800/90 px-3 py-2.5">
      <div className="max-w-3xl mx-auto space-y-2">
        {/* Row 1: Room info + Leave */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 font-mono-tech text-xs font-bold text-amber-300">
              #{room.code}
            </span>
            <span className="font-mono-tech text-xs text-zinc-300">
              РАУНД <strong className="text-zinc-100">{room.round}</strong>
            </span>
            <span className="text-zinc-700">|</span>
            <span className="font-mono-tech text-xs text-lime-400">
              ЖИВИХ: {aliveCount} <span className="text-zinc-500">/</span> МІСЦЬ: {room.settings.bunkerSlots}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!connected && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-500/20 text-red-300 text-[10px] font-mono-tech">
                <WifiOff className="w-3 h-3" />
                Офлайн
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

        {/* Row 2: Catastrophe & Bunker Modal Button */}
        <button
          type="button"
          onClick={onOpenWorldModal}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/35 text-left transition cursor-pointer"
        >
          <Radiation className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="truncate flex-1">
            <span className="text-[11px] font-mono-tech uppercase text-amber-300 block leading-tight">
              Катастрофа й Бункер (відкрити досьє)
            </span>
            <span className="text-xs font-semibold text-zinc-100 truncate block">
              {room.catastrophe?.title} • {room.bunker?.area} • Ізоляція {room.catastrophe?.duration}
            </span>
          </div>
        </button>

        {/* Row 3: Live Turn Speaker Queue + 1-Minute Timer */}
        {isTurnActive && (
          <div
            className={`rounded-xl px-3 py-2 border flex flex-wrap items-center justify-between gap-2 ${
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
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-100 truncate">
                  {turn.isMyTurn ? (
                    <span className="text-lime-300">ВАШ ХІД! (1 картка + промова)</span>
                  ) : (
                    <span>
                      Виступає: <strong className="text-amber-300">{turn.currentNickname}</strong>
                    </span>
                  )}
                </div>
                <div className="text-[10px] font-mono-tech text-zinc-400">
                  Черга в раунді: {Math.min(turn.currentIndex + 1, turn.order.length)} з {turn.order.length}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              {/* 1-Minute Countdown */}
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

              {/* End Turn / Host Skip */}
              {turn.isMyTurn && turn.myRevealedTraitThisRound && (
                <button
                  type="button"
                  onClick={() => onEndTurn(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-lime-500 hover:bg-lime-400 text-zinc-950 font-mono-tech text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  Далі
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}

              {room.isHost && !turn.isMyTurn && (
                <button
                  type="button"
                  onClick={() => onEndTurn(true)}
                  title="Передати хід наступному гравцю"
                  className="px-2 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 font-mono-tech text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <SkipForward className="w-3 h-3" />
                  Скіп
                </button>
              )}
            </div>
          </div>
        )}

        {/* All Turns Done Strip */}
        {room.phase === 'discussion' && turn?.allDone && (
          <div className="rounded-xl px-3 py-2 bg-red-950/40 border border-red-500/40 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-mono-tech text-red-200">
              <CheckCircle2 className="w-4 h-4 text-lime-400 shrink-0" />
              Усі відкрили по 1 картці в Раунді {room.round}!
            </span>
            <button
              type="button"
              onClick={onGoToVoting}
              className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-mono-tech text-[11px] font-bold cursor-pointer shrink-0"
            >
              До голосування &rarr;
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
