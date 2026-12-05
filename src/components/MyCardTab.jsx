import React from 'react';
import {
  Eye,
  CheckCircle2,
  Lock,
  Zap,
  Sparkles,
  Shield,
  Skull,
  VolumeX,
  Briefcase,
  Dna,
  HeartPulse,
  Dumbbell,
  Compass,
  Wrench,
  AlertTriangle,
  Backpack,
  Fingerprint,
  Mic,
  ArrowRight,
  IdCard
} from 'lucide-react';
import { TRAIT_META } from '../constants.js';

const ICON_MAP = {
  profession: Briefcase,
  biology: Dna,
  health: HeartPulse,
  physique: Dumbbell,
  hobby: Compass,
  skill: Wrench,
  phobia: AlertTriangle,
  baggage: Backpack,
  trait: Fingerprint
};

export default function MyCardTab({
  me,
  phase,
  turn,
  turnDurationSec = 60,
  onRevealTrait,
  onEndTurn,
  onShowSpecial,
  onRequestActivateSpecial
}) {
  if (!me || !me.cards) return null;

  const isMyTurn = phase === 'discussion' && Boolean(turn?.isMyTurn) && !turn?.allDone;
  const alreadyOpenedThisRound = Boolean(turn?.myRevealedTraitThisRound);
  const canOpenTraitNow = me.alive && isMyTurn && !alreadyOpenedThisRound;
  const canUseSpecial = me.alive && (phase === 'discussion' || phase === 'voting');

  return (
    <section id="my-card-section" className="space-y-3 scroll-mt-28">
      {/* Section Header */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-wider text-amber-400 font-bold">
          <IdCard className="w-4 h-4" />
          Моя картка ({me.nickname})
        </div>
        <div className="flex items-center gap-2">
          {me.alive ? (
            <span className="px-2 py-0.5 rounded bg-lime-500/15 border border-lime-500/30 text-lime-300 font-mono-tech text-[10px] font-bold uppercase">
              Живий • Відкрито {me.revealedCount}/{me.totalTraits}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 border border-red-500/35 text-red-300 font-mono-tech text-[10px] font-bold uppercase">
              <Skull className="w-3 h-3" />
              Вигнаний Р{me.exiledRound}
            </span>
          )}
        </div>
      </div>

      {/* Active modifiers strip if any */}
      {(me.voteShield || me.doubleVote || me.silencedForVote) && (
        <div className="flex flex-wrap gap-1.5 px-1">
          {me.voteShield && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[11px] font-mono-tech">
              <Shield className="w-3 h-3" /> Імунітет на голосуванні
            </span>
          )}
          {me.doubleVote && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-lime-500/20 text-lime-300 text-[11px] font-mono-tech">
              Х2 Подвійний голос
            </span>
          )}
          {me.silencedForVote && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 text-red-300 text-[11px] font-mono-tech">
              <VolumeX className="w-3 h-3" /> Голос заблоковано
            </span>
          )}
        </div>
      )}

      {/* My Turn Prompt */}
      {me.alive && isMyTurn && (
        <div
          className={`rounded-2xl p-3.5 border ${
            alreadyOpenedThisRound
              ? 'bg-lime-950/35 border-lime-400/50'
              : 'bg-amber-500/15 border-amber-400 shadow-lg shadow-amber-500/10'
          }`}
        >
          {alreadyOpenedThisRound ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-xs text-lime-200">
                <strong className="font-mono-tech uppercase block text-lime-300">
                  ✓ 1 картку на цей раунд відкрито!
                </strong>
                Переконуйте друзів до кінця хвилини або передайте слово наступному.
              </div>
              <button
                type="button"
                onClick={() => onEndTurn(false)}
                className="shrink-0 py-2.5 px-3.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-zinc-950 font-mono-tech font-extrabold text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Завершити хід
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-amber-100">
              <Mic className="w-4 h-4 text-amber-400 animate-bounce shrink-0" />
              <span>
                <strong className="font-mono-tech uppercase text-amber-300">
                  ЗАРАЗ ВАШ ХІД ({turnDurationSec === 45 ? '45 сек' : '1 хв'}):
                </strong>{' '}
                відкрийте <strong>рівно ОДНУ</strong> характеристику зі списку нижче!
              </span>
            </div>
          )}
        </div>
      )}

      {/* 9 Player Characteristics (Compact Tactical Cards) */}
      <div className="space-y-2">
        {TRAIT_META.map(({ key, label, code }) => {
          const item = me.cards[key];
          if (!item) return null;
          const Icon = ICON_MAP[key] || Briefcase;

          return (
            <div
              key={key}
              className={`rounded-xl px-3.5 py-2.5 border transition ${
                item.revealed ? 'terminal-panel-green' : 'terminal-panel'
              }`}
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        item.revealed ? 'text-lime-400' : 'text-amber-400'
                      }`}
                    />
                    <span className="text-[11px] font-mono-tech uppercase tracking-wider text-zinc-400">
                      [{code}] {label}
                    </span>
                    {item.revealed ? (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-mono-tech uppercase px-1.5 py-0.5 rounded bg-lime-500/20 text-lime-300">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Відкрито
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-mono-tech uppercase px-1.5 py-0.5 rounded bg-zinc-800/90 text-zinc-500">
                        <Lock className="w-2.5 h-2.5" />
                        Сховано
                      </span>
                    )}
                  </div>

                  <div className="text-xs sm:text-sm font-semibold text-zinc-100 leading-snug">
                    {item.value}
                  </div>
                </div>

                {!item.revealed && me.alive && (
                  canOpenTraitNow ? (
                    <button
                      type="button"
                      onClick={() => onRevealTrait(key)}
                      className="shrink-0 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-mono-tech text-[11px] font-extrabold flex items-center gap-1 transition shadow-md shadow-amber-500/20 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Відкрити
                    </button>
                  ) : (
                    <span className="shrink-0 px-2 py-1 rounded-lg bg-zinc-900/80 border border-zinc-800/90 font-mono-tech text-[10px] text-zinc-500">
                      {alreadyOpenedThisRound ? '1/1' : 'Черга'}
                    </span>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Special Action Cards */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-wider text-amber-400 px-1">
          <Sparkles className="w-3.5 h-3.5" />
          Мої спецкарти дії ({me.specialCards.filter((c) => !c.used).length}/{me.specialCards.length} доступно)
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5">
          {me.specialCards.map((sc, idx) => (
            <div
              key={sc.id}
              className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2.5 ${
                sc.used
                  ? 'bg-zinc-900/50 border-zinc-800 opacity-70'
                  : 'bg-gradient-to-b from-amber-950/30 to-zinc-950 border-amber-500/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono-tech uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                    Спецкарта #{idx + 1}
                  </span>
                  <span className="text-[10px] font-mono-tech text-zinc-400">
                    {sc.used ? 'Активовано' : sc.revealed ? 'Показано' : 'Таємно'}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-zinc-100">{sc.title}</h3>
                <p className="text-xs text-zinc-300 leading-relaxed">{sc.description}</p>
                {sc.resultNote && (
                  <div className="text-[11px] text-lime-300 bg-lime-500/10 border border-lime-500/25 rounded-lg p-1.5">
                    ✓ {sc.resultNote}
                  </div>
                )}
              </div>

              {!sc.used && canUseSpecial && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onRequestActivateSpecial(sc)}
                    className="flex-1 py-2 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-mono-tech font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                  >
                    <Zap className="w-3 h-3 fill-current" />
                    Активувати
                  </button>
                  {!sc.revealed && (
                    <button
                      type="button"
                      onClick={() => onShowSpecial(sc.id)}
                      className="py-2 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-mono-tech text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      Показати
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
