import React, { useEffect, useState, useRef } from 'react';
import {
  Radiation,
  Clock,
  Pause,
  Play,
  RotateCcw,
  LogOut,
  WifiOff
} from 'lucide-react';
import { playTerminalSound } from '../constants.js';

export default function HeaderBar({
  room,
  connected,
  onOpenWorldModal,
  onTimerControl,
  onLeaveRoom
}) {
  const [displayMs, setDisplayMs] = useState(room.timer?.remainingMs || 0);
  const offsetRef = useRef(0);
  const alarmedRef = useRef(false);

  useEffect(() => {
    if (room.timer?.serverNow) {
      offsetRef.current = room.timer.serverNow - Date.now();
    }
    if (!room.timer?.running) {
      setDisplayMs(room.timer?.remainingMs || 0);
    } else if (room.timer?.endsAt) {
      const rem = Math.max(0, room.timer.endsAt - (Date.now() + offsetRef.current));
      setDisplayMs(rem);
      if (rem > 1500) {
        alarmedRef.current = false;
      }
    }
  }, [room.timer]);

  useEffect(() => {
    if (!room.timer?.running || !room.timer?.endsAt) return undefined;
    const id = setInterval(() => {
      const nowServer = Date.now() + offsetRef.current;
      const rem = Math.max(0, room.timer.endsAt - nowServer);
      setDisplayMs(rem);
      if (rem === 0 && !alarmedRef.current) {
        alarmedRef.current = true;
        playTerminalSound('alarm');
      }
    }, 250);
    return () => clearInterval(id);
  }, [room.timer]);

  const aliveCount = room.players.filter((p) => p.alive).length;
  const totalSec = Math.ceil(displayMs / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  const timerEnabled = room.settings.discussionTimerSec > 0 && room.phase === 'discussion';
  const isTimeUp = timerEnabled && totalSec === 0;

  return (
    <header className="sticky top-0 z-40 bg-[#0b0e13]/95 backdrop-blur-md border-b border-zinc-800/90 px-3 py-2.5">
      <div className="max-w-3xl mx-auto space-y-2">
        {/* Row 1: Room info + Bunker Dossier Button + Leave */}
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

        {/* Row 2: Catastrophe/Bunker Modal Trigger + Timer */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenWorldModal}
            className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/35 text-left transition cursor-pointer"
          >
            <Radiation className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="truncate">
              <span className="text-[11px] font-mono-tech uppercase text-amber-300 block leading-tight">
                Катастрофа й Бункер (відкрити досьє)
              </span>
              <span className="text-xs font-semibold text-zinc-100 truncate block">
                {room.catastrophe?.title} • {room.bunker?.area}
              </span>
            </div>
          </button>

          {timerEnabled && (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border font-mono-tech ${
                isTimeUp
                  ? 'bg-red-500/20 border-red-500 text-red-300 animate-pulse'
                  : totalSec <= 15
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  : 'bg-zinc-900/90 border-zinc-700 text-zinc-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-sm font-bold tracking-wider">
                {mm}:{ss}
              </span>
              {room.isHost && (
                <div className="flex items-center gap-1 ml-1 pl-1.5 border-l border-zinc-700">
                  <button
                    type="button"
                    onClick={() => onTimerControl(room.timer.running ? 'pause' : 'resume')}
                    title={room.timer.running ? 'Пауза' : 'Старт'}
                    className="p-1 rounded hover:bg-zinc-800 text-zinc-300 cursor-pointer"
                  >
                    {room.timer.running ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5 text-lime-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTimerControl('reset')}
                    title="Скинути таймер"
                    className="p-1 rounded hover:bg-zinc-800 text-zinc-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
