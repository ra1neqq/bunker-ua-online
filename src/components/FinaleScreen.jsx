import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldX,
  Radiation,
  Skull,
  RotateCcw,
  LogOut,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Award,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Activity,
  Cpu,
  UserCheck,
  RefreshCw,
  Gavel
} from 'lucide-react';
import { TRAIT_META } from '../constants.js';

export default function FinaleScreen({
  room,
  onRestartRoom,
  onRegenerateSurvival,
  onLeaveRoom,
  loading
}) {
  const [showExiled, setShowExiled] = useState(true);
  const [simDots, setSimDots] = useState(0);

  const survivors = room.players.filter((p) => p.alive);
  const exiled = room.players.filter((p) => !p.alive);
  const isGenerating = room.survivalStatus === 'generating' || !room.survivalOutcome;
  const outcome = room.survivalOutcome;
  const survived = outcome ? outcome.survived : true;

  useEffect(() => {
    if (!isGenerating) return undefined;
    const id = setInterval(() => {
      setSimDots((d) => (d + 1) % 4);
    }, 450);
    return () => clearInterval(id);
  }, [isGenerating]);

  return (
    <div className="min-h-screen max-w-5xl mx-auto px-4 py-6 space-y-6 pb-24">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-tech text-xs text-amber-400 uppercase tracking-widest">
          ФІНАЛ ПАРТІЇ // БУНКЕР #{room.code}
        </span>
        <div className="flex items-center gap-2">
          {room.isHost && !isGenerating && (
            <button
              type="button"
              onClick={onRegenerateSurvival}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-mono-tech text-amber-300 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Перегенерувати сценарій
            </button>
          )}
          <button
            type="button"
            onClick={onLeaveRoom}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono-tech text-zinc-400 hover:text-red-400 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Вийти
          </button>
        </div>
      </div>

      {/* LIVE AI GENERATION IN PROGRESS */}
      {isGenerating ? (
        <div className="terminal-panel rounded-3xl p-6 sm:p-8 space-y-5 border-amber-400/50">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/50 text-amber-400">
              <Cpu className="w-9 h-9 animate-spin" />
            </div>

            <div className="font-mono-tech text-xs uppercase tracking-[0.22em] text-amber-400 font-bold">
              Ядро термінала моделює майбутнє{'.'.repeat(simDots)}
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-zinc-100">
              Генерація унікального фіналу на основі карток виживших...
            </h1>

            <p className="text-xs sm:text-sm text-zinc-300 max-w-xl leading-relaxed">
              ШІ аналізує професії, хвороби, фобії, статуру, навички та багаж гравців{' '}
              <strong className="text-amber-300">
                {survivors.map((s) => s.nickname).join(', ')}
              </strong>{' '}
              проти катастрофи «{room.catastrophe?.title}» ({room.catastrophe?.duration}).
            </p>
          </div>

          {/* Animated Telemetry Stream */}
          <div className="max-w-xl mx-auto rounded-2xl bg-zinc-950/90 border border-zinc-800 p-4 font-mono-tech text-xs space-y-2">
            <div className="flex items-center gap-2 text-lime-400">
              <span className="w-2 h-2 rounded-full bg-lime-400 animate-ping" />
              <span>
                {room.survivalStep ||
                  'Співставлення медичних діагнозів, ресурсів бункера та навичок команди...'}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-zinc-900 overflow-hidden">
              <div className="h-full w-2/3 bg-gradient-to-r from-amber-500 via-lime-400 to-amber-500 animate-pulse rounded-full" />
            </div>
            <div className="text-[11px] text-zinc-500">
              Поки триває розрахунок (~5–10 с), перегляньте всі відкриті картки учасників нижче!
            </div>
          </div>
        </div>
      ) : (
        /* GENERATED AI VERDICT & BESPOKE CHRONICLE */
        <div
          className={`rounded-3xl p-5 sm:p-7 space-y-6 ${
            survived ? 'terminal-panel-green' : 'terminal-panel-red'
          }`}
        >
          <div className="text-center space-y-2.5">
            <div
              className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl border mx-auto ${
                survived
                  ? 'bg-lime-500/15 border-lime-400/50 text-lime-400'
                  : 'bg-red-500/20 border-red-500/50 text-red-400'
              }`}
            >
              {survived ? <ShieldCheck className="w-9 h-9" /> : <ShieldX className="w-9 h-9" />}
            </div>

            <div
              className={`font-mono-tech text-xs uppercase tracking-[0.2em] font-bold ${
                survived ? 'text-lime-400' : 'text-red-400'
              }`}
            >
              Згенерований підсумок ізоляції ({room.catastrophe?.duration})
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-100 leading-tight">
              {outcome.verdictTitle}
            </h1>
          </div>

          {/* Survival Probability Meter */}
          <div className="max-w-lg mx-auto space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono-tech">
              <span className="flex items-center gap-1.5 text-zinc-300">
                <Activity className="w-3.5 h-3.5 text-amber-400" />
                Розрахований шанс виживання цього складу:
              </span>
              <span
                className={`text-base font-extrabold ${
                  survived ? 'text-lime-300' : 'text-red-300'
                }`}
              >
                {outcome.chancePercent}%
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden">
              <div
                style={{ width: `${outcome.chancePercent}%` }}
                className={`h-full rounded-full transition-all duration-700 ${
                  survived
                    ? 'bg-gradient-to-r from-amber-400 via-lime-400 to-emerald-400'
                    : 'bg-gradient-to-r from-red-700 via-red-500 to-amber-500'
                }`}
              />
            </div>
          </div>

          {/* 3-Act Dynamic Chronicle */}
          {outcome.chronicle?.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {outcome.chronicle.map((act, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-zinc-950/80 border border-zinc-800/90 p-4 space-y-1.5"
                >
                  <div className="text-[11px] font-mono-tech uppercase tracking-wider text-amber-400 font-bold">
                    Етап {idx + 1} // {act.period}
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">{act.event}</p>
                </div>
              ))}
            </div>
          )}

          {/* Individual Survivor Role Breakdown */}
          {outcome.playerRoles?.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-wider text-lime-300 font-bold">
                <UserCheck className="w-4 h-4" />
                Персональний внесок кожного вижившого:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {outcome.playerRoles.map((pr, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-zinc-950/75 border border-zinc-800 p-3.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-zinc-100">{pr.nickname}</span>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/35 font-mono-tech text-[10px] text-amber-300 font-bold">
                        {pr.roleBadge}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">{pr.impact}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Voting / Exile Evaluation */}
          {outcome.exileComment && (
            <div className="rounded-xl bg-zinc-950/80 border border-amber-500/30 p-3.5 flex items-start gap-2.5 text-xs">
              <Gavel className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-mono-tech uppercase text-amber-300 font-bold block mb-0.5">
                  Оцінка рішень голосування (кого залишили за дверима):
                </span>
                <span className="text-zinc-200 leading-relaxed">{outcome.exileComment}</span>
              </div>
            </div>
          )}

          {/* Concrete Card-Linked Factors */}
          {outcome.factors?.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-mono-tech uppercase tracking-wider text-zinc-400">
                Вирішальні фактори комбінації карток:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {outcome.factors.map((f, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl p-3 border text-xs flex items-start gap-2.5 ${
                      f.type === 'good'
                        ? 'bg-lime-950/30 border-lime-500/30 text-lime-100'
                        : f.type === 'bad'
                        ? 'bg-red-950/35 border-red-500/35 text-red-100'
                        : 'bg-amber-950/25 border-amber-500/30 text-amber-100'
                    }`}
                  >
                    {f.type === 'good' ? (
                      <CheckCircle2 className="w-4 h-4 text-lime-400 shrink-0 mt-0.5" />
                    ) : f.type === 'bad' ? (
                      <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold">{f.title}</div>
                      <div className="text-zinc-300 mt-0.5 leading-snug">{f.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Catastrophe & Bunker Summary */}
      {room.catastrophe && room.bunker && (
        <div className="terminal-panel rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-mono-tech uppercase text-red-400">
              <Radiation className="w-4 h-4" />
              Катастрофа ({room.catastrophe.destruction}, ізоляція {room.catastrophe.duration})
            </div>
            <div className="font-bold text-base text-zinc-100">{room.catastrophe.title}</div>
            <p className="text-xs text-zinc-400 leading-relaxed">{room.catastrophe.description}</p>
          </div>

          <div className="space-y-1.5 border-t md:border-t-0 md:border-l border-zinc-800 pt-3 md:pt-0 md:pl-4">
            <div className="text-xs font-mono-tech uppercase text-amber-400">
              Бункер ({room.bunker.area})
            </div>
            <div className="font-semibold text-sm text-zinc-100">{room.bunker.title}</div>
            <div className="text-xs text-zinc-300">
              <strong>Ресурси:</strong> {room.bunker.resources.join(' • ')}
            </div>
            <div className="text-xs text-zinc-400">
              <strong>Особливості:</strong> {room.bunker.features.join(' • ')}
            </div>
          </div>
        </div>
      )}

      {/* Survivors Full Dossiers */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-wider text-lime-400 px-1">
          <Award className="w-4 h-4" />
          Ті, хто увійшли до бункера ({survivors.length}) — Повні розкриті досьє
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {survivors.map((p) => (
            <div key={p.id} className="terminal-panel-green rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-lime-500/20 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-base text-lime-300">{p.nickname}</span>
                  {p.isMe && (
                    <span className="text-[10px] font-mono-tech px-1.5 py-0.5 rounded bg-lime-500/20 text-lime-200">
                      Ви
                    </span>
                  )}
                </div>
                <span className="px-2.5 py-0.5 rounded-md bg-lime-500/20 text-lime-300 font-mono-tech text-[10px] uppercase font-bold">
                  У бункері
                </span>
              </div>

              {p.cards && (
                <div className="space-y-1.5">
                  {TRAIT_META.map(({ key, label }) => (
                    <div
                      key={key}
                      className="flex items-start justify-between gap-2 text-xs bg-zinc-950/60 rounded-lg px-2.5 py-1.5 border border-lime-500/15"
                    >
                      <span className="font-mono-tech text-zinc-400 shrink-0 w-24">{label}:</span>
                      <span className="text-zinc-100 font-medium text-right flex-1 leading-snug">
                        {p.cards[key]?.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {p.specialCards?.length > 0 && (
                <div className="pt-1 space-y-1">
                  {p.specialCards.map((sc) => (
                    <div
                      key={sc.id}
                      className="text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-200 flex items-center justify-between gap-2"
                    >
                      <span className="inline-flex items-center gap-1 truncate">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        {sc.title}
                      </span>
                      <span className="font-mono-tech text-[10px] text-zinc-400 shrink-0">
                        {sc.used ? 'Використано' : 'Не використано'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Exiled Section */}
      {exiled.length > 0 && (
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={() => setShowExiled((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs font-mono-tech uppercase tracking-wider text-red-300 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Skull className="w-4 h-4 text-red-400" />
              Залишилися за дверима бункера ({exiled.length}) — Повні досьє
            </span>
            {showExiled ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showExiled && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {exiled.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl p-4 bg-zinc-950/75 border border-red-900/35 space-y-2.5 opacity-90"
                >
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                    <span className="font-bold text-sm text-zinc-300">{p.nickname}</span>
                    <span className="text-[10px] font-mono-tech px-2 py-0.5 rounded bg-red-500/15 text-red-300">
                      Вигнаний у раунді {p.exiledRound}
                    </span>
                  </div>
                  {p.cards && (
                    <div className="space-y-1">
                      {TRAIT_META.map(({ key, label }) => (
                        <div key={key} className="flex justify-between gap-2 text-xs py-0.5">
                          <span className="text-zinc-500 font-mono-tech shrink-0">{label}:</span>
                          <span className="text-zinc-300 text-right">{p.cards[key]?.value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sticky Restart Action */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-[#090c10]/95 backdrop-blur-md border-t border-zinc-800 p-3">
        <div className="max-w-xl mx-auto">
          {room.isHost ? (
            <button
              type="button"
              disabled={loading}
              onClick={onRestartRoom}
              className="w-full py-3.5 px-5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-mono-tech font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-amber-500/20 transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Нова гра в цій же кімнаті
            </button>
          ) : (
            <div className="w-full py-3 px-4 rounded-2xl bg-zinc-900 border border-zinc-800 text-center font-mono-tech text-xs text-zinc-300">
              Очікуємо, поки хост натисне «Нова гра в цій же кімнаті»...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
