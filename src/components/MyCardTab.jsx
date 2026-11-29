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
  Compass,
  AlertTriangle,
  Backpack,
  Fingerprint,
  Mic,
  ArrowRight,
  Hourglass
} from 'lucide-react';
import { TRAIT_META } from '../constants.js';

const ICON_MAP = {
  profession: Briefcase,
  biology: Dna,
  health: HeartPulse,
  hobby: Compass,
  phobia: AlertTriangle,
  baggage: Backpack,
  trait: Fingerprint
};

export default function MyCardTab({
  me,
  phase,
  turn,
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
    <div className="space-y-4">
      {/* Turn Callout Banner for Current Player */}
      {me.alive && phase === 'discussion' && turn && !turn.allDone && (
        <div
          className={`rounded-2xl p-4 border space-y-2.5 ${
            isMyTurn
              ? alreadyOpenedThisRound
                ? 'bg-lime-950/35 border-lime-400/50'
                : 'bg-amber-500/15 border-amber-400 shadow-lg shadow-amber-500/10'
              : 'bg-zinc-900/75 border-zinc-800'
          }`}
        >
          {isMyTurn ? (
            alreadyOpenedThisRound ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-mono-tech uppercase text-lime-300 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-lime-400 shrink-0" />
                  Картку на цей раунд відкрито! (Ліміт: 1 за раунд)
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed">
                  У вас триває ваша хвилина на виступ — поясніть іншим свою користь для бункера або передайте хід наступному гравцю.
                </p>
                <button
                  type="button"
                  onClick={() => onEndTurn(false)}
                  className="w-full py-3 px-4 rounded-xl bg-lime-500 hover:bg-lime-400 text-zinc-950 font-mono-tech font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  Завершити мій виступ &rarr; Передати хід
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-mono-tech uppercase text-amber-300 font-extrabold">
                  <Mic className="w-4 h-4 text-amber-400 animate-bounce shrink-0" />
                  ЗАРАЗ ВАША ЧЕРГА! У ВАС 1 ХВИЛИНА
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed">
                  Оберіть і відкрийте <strong>рівно ОДНУ</strong> закриту характеристику нижче, після чого аргументуйте свою цінність у бункері.
                </p>
              </div>
            )
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 text-zinc-300 font-mono-tech">
                <Hourglass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                Зараз виступає: <strong className="text-amber-300">{turn.currentNickname}</strong>
              </span>
              <span className="text-[11px] font-mono-tech text-zinc-500">
                {alreadyOpenedThisRound ? 'Ваш хід вже був ✓' : 'Очікуйте своєї черги'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Player Status Strip */}
      <div
        className={`rounded-2xl p-3.5 border flex flex-wrap items-center justify-between gap-2 ${
          me.alive
            ? 'bg-lime-950/20 border-lime-500/30'
            : 'bg-red-950/30 border-red-500/40'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {me.alive ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-lime-500/20 text-lime-300 font-mono-tech text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-lime-400 animate-ping" />
              ЖИВИЙ КАНДИДАТ
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/25 text-red-300 font-mono-tech text-xs font-bold">
              <Skull className="w-3.5 h-3.5" />
              ВИГНАНИЙ (РАУНД {me.exiledRound})
            </span>
          )}

          {me.voteShield && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[11px] font-mono-tech">
              <Shield className="w-3 h-3" /> Імунітет
            </span>
          )}
          {me.doubleVote && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-lime-500/20 text-lime-300 text-[11px] font-mono-tech">
              Х2 Голос
            </span>
          )}
          {me.silencedForVote && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 text-red-300 text-[11px] font-mono-tech">
              <VolumeX className="w-3 h-3" /> Без голосу
            </span>
          )}
        </div>

        <div className="text-xs font-mono-tech text-zinc-400">
          Відкрито: <strong className="text-zinc-100">{me.revealedCount}</strong> / {me.totalTraits}
        </div>
      </div>

      {/* 7 Main Characteristics */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-mono-tech uppercase tracking-wider text-zinc-400 px-1">
          <span>Особова картка виживальника</span>
          <span className="text-[11px] text-amber-400/90">1 картка / раунд</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {TRAIT_META.map(({ key, label, code }) => {
            const item = me.cards[key];
            if (!item) return null;
            const Icon = ICON_MAP[key] || Briefcase;

            return (
              <div
                key={key}
                className={`rounded-2xl p-3.5 sm:p-4 border transition ${
                  item.revealed ? 'terminal-panel-green' : 'terminal-panel'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          item.revealed ? 'text-lime-400' : 'text-amber-400'
                        }`}
                      />
                      <span className="text-xs font-mono-tech uppercase tracking-wider text-zinc-400">
                        [{code}] {label}
                      </span>
                      {item.revealed ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech uppercase px-1.5 py-0.5 rounded bg-lime-500/20 text-lime-300">
                          <CheckCircle2 className="w-3 h-3" />
                          Відкрито
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech uppercase px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                          <Lock className="w-2.5 h-2.5" />
                          Приховано
                        </span>
                      )}
                    </div>

                    <div className="text-sm sm:text-base font-semibold text-zinc-100 leading-snug">
                      {item.value}
                    </div>
                  </div>

                  {!item.revealed && me.alive && (
                    canOpenTraitNow ? (
                      <button
                        type="button"
                        onClick={() => onRevealTrait(key)}
                        className="shrink-0 self-center py-2.5 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-mono-tech text-xs font-extrabold flex items-center gap-1.5 transition shadow-md shadow-amber-500/20 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Відкрити всім
                      </button>
                    ) : (
                      <span className="shrink-0 self-center px-2.5 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 font-mono-tech text-[10px] text-zinc-500">
                        {alreadyOpenedThisRound ? 'Вже відкрито 1/1' : 'Не ваш хід'}
                      </span>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2 Special Action Cards */}
      <div className="space-y-2.5 pt-2">
        <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-wider text-amber-400 px-1">
          <Sparkles className="w-4 h-4" />
          Спецкарти дії ({me.specialCards.filter((c) => !c.used).length} доступно • поза лімітом ходу)
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {me.specialCards.map((sc, idx) => (
            <div
              key={sc.id}
              className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
                sc.used
                  ? 'bg-zinc-900/50 border-zinc-800 opacity-75'
                  : 'bg-gradient-to-b from-amber-950/30 to-zinc-950 border-amber-500/40 shadow-lg'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono-tech uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                    Спецкарта #{idx + 1}
                  </span>
                  {sc.used ? (
                    <span className="text-[10px] font-mono-tech uppercase px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">
                      Активовано
                    </span>
                  ) : sc.revealed ? (
                    <span className="text-[10px] font-mono-tech uppercase px-2 py-0.5 rounded bg-lime-500/20 text-lime-300">
                      Показано всім
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono-tech uppercase px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">
                      Секретно
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-zinc-100">{sc.title}</h3>
                <p className="text-xs text-zinc-300 leading-relaxed">{sc.description}</p>

                {sc.resultNote && (
                  <div className="mt-2 text-[11px] text-lime-300 bg-lime-500/10 border border-lime-500/25 rounded-lg p-2">
                    ✓ {sc.resultNote}
                  </div>
                )}
              </div>

              {!sc.used && canUseSpecial && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onRequestActivateSpecial(sc)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-mono-tech font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 fill-current" />
                    Активувати
                  </button>
                  {!sc.revealed && (
                    <button
                      type="button"
                      onClick={() => onShowSpecial(sc.id)}
                      className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-mono-tech text-xs flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Показати всім
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
