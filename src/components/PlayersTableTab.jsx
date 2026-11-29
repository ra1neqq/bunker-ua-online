import React from 'react';
import {
  Crown,
  Lock,
  Skull,
  Shield,
  VolumeX,
  Sparkles,
  Mic,
  Check,
  Users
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
    <section id="friends-section" className="space-y-3 scroll-mt-28">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-wider text-lime-400 font-bold">
          <Users className="w-4 h-4" />
          Стіл гравців — Відкриті характеристики ({room.players.length})
        </div>
        <div className="text-xs font-mono-tech text-amber-400">
          Місць: <strong>{room.settings.bunkerSlots}</strong>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sortedPlayers.map((p) => {
          const visibleSpecials = (p.specialCards || []).filter(
            (sc) => sc.revealed || sc.used
          );
          const isSpeakingNow = currentSpeakerId === p.id;
          const openedInRound = revealedThisRoundSet.has(p.id);

          const openedTraits = p.cards
            ? TRAIT_META.filter(({ key }) => p.cards[key]?.revealed)
            : [];
          const closedTraits = p.cards
            ? TRAIT_META.filter(({ key }) => !p.cards[key]?.revealed)
            : [];

          return (
            <div
              key={p.id}
              className={`rounded-2xl p-3.5 border transition flex flex-col justify-between gap-2.5 ${
                !p.alive
                  ? 'bg-zinc-950/60 border-red-900/40 opacity-75'
                  : isSpeakingNow
                  ? 'terminal-panel-green border-lime-400/60'
                  : p.isMe
                  ? 'terminal-panel border-amber-500/45'
                  : 'terminal-panel'
              }`}
            >
              <div className="space-y-2.5">
                {/* Player Header */}
                <div className="flex items-center justify-between gap-2 border-b border-zinc-800/90 pb-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        p.connected ? 'bg-lime-400' : 'bg-zinc-600'
                      }`}
                      title={p.connected ? 'На зв’язку' : 'Тимчасово офлайн'}
                    />
                    <span
                      className={`font-bold text-sm truncate ${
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

                  <div className="flex items-center gap-1 shrink-0">
                    {isSpeakingNow && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-lime-500/25 text-lime-200 text-[10px] font-mono-tech font-bold">
                        <Mic className="w-3 h-3 animate-pulse" />
                        Хід
                      </span>
                    )}
                    {!isSpeakingNow && p.alive && openedInRound && (
                      <span
                        title="Вже відкрив картку в цьому раунді"
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-zinc-800 text-lime-300 text-[10px] font-mono-tech"
                      >
                        <Check className="w-3 h-3" /> Р{room.round}
                      </span>
                    )}
                    {p.voteShield && p.alive && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono-tech">
                        <Shield className="w-3 h-3" />
                      </span>
                    )}
                    {p.doubleVote && p.alive && (
                      <span className="px-1.5 py-0.5 rounded bg-lime-500/20 text-lime-300 text-[10px] font-mono-tech">
                        Х2
                      </span>
                    )}
                    {p.silencedForVote && p.alive && (
                      <VolumeX className="w-3.5 h-3.5 text-red-400" title="Без голосу" />
                    )}

                    {p.alive ? (
                      <span className="px-2 py-0.5 rounded bg-lime-500/15 border border-lime-500/30 text-lime-300 font-mono-tech text-[10px] font-bold">
                        {p.revealedCount}/{p.totalTraits}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/15 border border-red-500/30 text-red-300 font-mono-tech text-[10px] font-bold">
                        <Skull className="w-3 h-3" />
                        Вигнаний Р{p.exiledRound}
                      </span>
                    )}
                  </div>
                </div>

                {/* Opened Traits — Crisp Prominent Rows */}
                {openedTraits.length > 0 ? (
                  <div className="space-y-1.5">
                    {openedTraits.map(({ key, label }) => (
                      <div
                        key={key}
                        className="flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/95 border border-zinc-800 text-xs"
                      >
                        <span className="font-mono-tech text-[11px] text-lime-400/90 shrink-0">
                          {label}:
                        </span>
                        <span className="text-zinc-100 font-medium text-right flex-1 leading-snug">
                          {p.cards[key]?.value}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-2 text-center text-xs font-mono-tech text-zinc-500 bg-zinc-950/50 rounded-lg border border-zinc-800/60">
                    Ще не відкрито жодної характеристики
                  </div>
                )}

                {/* Revealed Special Cards */}
                {visibleSpecials.length > 0 && (
                  <div className="space-y-1 pt-1">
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

              {/* Still Closed Categories as Compact Chips */}
              {closedTraits.length > 0 && (
                <div className="pt-2 border-t border-zinc-800/60 flex flex-wrap gap-1">
                  {closedTraits.map(({ key, label }) => (
                    <span
                      key={key}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-950/70 border border-zinc-800/80 text-[10px] font-mono-tech text-zinc-500"
                    >
                      <Lock className="w-2.5 h-2.5" />
                      {label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
