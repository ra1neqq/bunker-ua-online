import React from 'react';
import {
  Crown,
  Lock,
  Skull,
  Shield,
  VolumeX,
  Sparkles,
  Mic,
  Check
} from 'lucide-react';
import { TRAIT_META } from '../constants.js';

export default function PlayersTableTab({ room }) {
  // Alive players first, exiled players below
  const sortedPlayers = [...room.players].sort((a, b) => {
    if (a.alive === b.alive) return 0;
    return a.alive ? -1 : 1;
  });

  const currentSpeakerId =
    room.phase === 'discussion' && !room.turn?.allDone ? room.turn?.currentPlayerId : null;
  const revealedThisRoundSet = new Set(room.turn?.revealedPlayerIds || []);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between px-1">
        <div className="text-xs font-mono-tech uppercase tracking-wider text-zinc-400">
          Стіл гравців // Відкриті досьє
        </div>
        <div className="text-xs font-mono-tech text-amber-400">
          Місць у бункері: <strong>{room.settings.bunkerSlots}</strong>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {sortedPlayers.map((p) => {
          const visibleSpecials = (p.specialCards || []).filter(
            (sc) => sc.revealed || sc.used
          );
          const isSpeakingNow = currentSpeakerId === p.id;
          const openedInRound = revealedThisRoundSet.has(p.id);

          return (
            <div
              key={p.id}
              className={`rounded-2xl p-4 border transition ${
                !p.alive
                  ? 'bg-zinc-950/60 border-red-900/40 opacity-80'
                  : isSpeakingNow
                  ? 'terminal-panel-green border-lime-400/60'
                  : p.isMe
                  ? 'terminal-panel border-amber-500/45'
                  : 'terminal-panel'
              }`}
            >
              {/* Player Header */}
              <div className="flex items-center justify-between gap-2 border-b border-zinc-800/90 pb-2.5 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      p.connected ? 'bg-lime-400' : 'bg-zinc-600'
                    }`}
                    title={p.connected ? 'На зв’язку' : 'Тимчасово не в мережі'}
                  />
                  <span
                    className={`font-bold text-sm sm:text-base truncate ${
                      p.alive ? 'text-zinc-100' : 'text-zinc-400 line-through'
                    }`}
                  >
                    {p.nickname}
                  </span>
                  {p.isMe && (
                    <span className="text-[10px] font-mono-tech px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                      Ви
                    </span>
                  )}
                  {p.isHost && (
                    <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" title="Хост" />
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isSpeakingNow && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-lime-500/25 text-lime-200 text-[10px] font-mono-tech font-bold">
                      <Mic className="w-3 h-3 animate-pulse" />
                      Хід
                    </span>
                  )}
                  {!isSpeakingNow && p.alive && openedInRound && (
                    <span
                      title="Відкрив картку в цьому раунді"
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-zinc-800 text-lime-300 text-[10px] font-mono-tech"
                    >
                      <Check className="w-3 h-3" /> Р{room.round}
                    </span>
                  )}
                  {p.voteShield && p.alive && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono-tech">
                      <Shield className="w-3 h-3" /> Імунітет
                    </span>
                  )}
                  {p.doubleVote && p.alive && (
                    <span className="px-1.5 py-0.5 rounded bg-lime-500/20 text-lime-300 text-[10px] font-mono-tech">
                      Х2
                    </span>
                  )}
                  {p.silencedForVote && p.alive && (
                    <VolumeX className="w-3.5 h-3.5 text-red-400" title="Позбавлений голосу" />
                  )}

                  {p.alive ? (
                    <span className="px-2 py-0.5 rounded-md bg-lime-500/15 border border-lime-500/30 text-lime-300 font-mono-tech text-[10px] uppercase font-bold">
                      Живий
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-500/15 border border-red-500/30 text-red-300 font-mono-tech text-[10px] uppercase font-bold">
                      <Skull className="w-3 h-3" />
                      Вигнаний Р{p.exiledRound}
                    </span>
                  )}
                </div>
              </div>

              {/* Traits List */}
              {p.cards && (
                <div className="space-y-1.5">
                  {TRAIT_META.map(({ key, label }) => {
                    const trait = p.cards[key];
                    const isOpen = trait?.revealed;
                    return (
                      <div
                        key={key}
                        className={`flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs ${
                          isOpen
                            ? 'bg-zinc-900/90 border border-zinc-800'
                            : 'bg-zinc-950/40 text-zinc-600'
                        }`}
                      >
                        <span className="font-mono-tech text-[11px] text-zinc-400 shrink-0 w-24">
                          {label}:
                        </span>
                        {isOpen ? (
                          <span className="text-zinc-100 font-medium text-right flex-1 leading-snug">
                            {trait.value}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] text-zinc-600">
                            <Lock className="w-3 h-3" />
                            Закрито
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Revealed Special Cards */}
              {visibleSpecials.length > 0 && (
                <div className="mt-2.5 pt-2.5 border-t border-zinc-800/80 space-y-1.5">
                  {visibleSpecials.map((sc) => (
                    <div
                      key={sc.id}
                      className="rounded-lg bg-amber-500/10 border border-amber-500/25 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono-tech text-amber-300">
                        <span className="inline-flex items-center gap-1 font-bold">
                          <Sparkles className="w-3 h-3" />
                          {sc.title}
                        </span>
                        <span>{sc.used ? 'Активовано' : 'Показано'}</span>
                      </div>
                      {sc.description && (
                        <div className="text-[11px] text-zinc-300 mt-0.5 leading-snug">
                          {sc.description}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
