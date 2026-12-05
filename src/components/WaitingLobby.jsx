import React, { useState } from 'react';
import {
  Copy,
  Check,
  Crown,
  Users,
  Clock,
  ShieldCheck,
  Play,
  LogOut,
  UserMinus,
  Minus,
  Plus,
  Link2,
  Bot,
  Flame,
  Sparkles,
  Wrench,
  Sliders
} from 'lucide-react';
import { GAME_MODES_META } from '../constants.js';

export default function WaitingLobby({
  room,
  onUpdateSettings,
  onOpenCustomCards,
  onStartGame,
  onLeaveRoom,
  onKickPlayer,
  onAddBots,
  loading
}) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const playerCount = room.players.length;
  const canStart = playerCount >= 4;
  const maxSlots = Math.max(1, Math.max(4, playerCount) - 1);
  const gameMode = room.settings?.gameMode || 'classic';
  const activeModeMeta =
    GAME_MODES_META.find((m) => m.id === gameMode) || GAME_MODES_META[0];
  const customCount = room.customCardsCount || 0;
  const customSavedTotal = room.customCardsTotalSaved || 0;
  const customMode = room.settings?.customCardsMode || 'priority';

  const copyInviteLink = async () => {
    const url = `${window.location.origin}/?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const adjustSlots = (delta) => {
    const next = Math.min(maxSlots, Math.max(1, room.settings.bunkerSlots + delta));
    onUpdateSettings({ bunkerSlots: next, bunkerSlotsAuto: false });
  };

  return (
    <div className="min-h-screen max-w-xl mx-auto px-4 py-5 flex flex-col gap-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div className="text-xs font-mono-tech text-amber-400 tracking-wider uppercase">
          ШЛЮЗ ОЧІКУВАННЯ // ЛОБІ
        </div>
        <button
          type="button"
          onClick={onLeaveRoom}
          className="inline-flex items-center gap-1.5 text-xs font-mono-tech text-zinc-400 hover:text-red-400 bg-zinc-900/80 border border-zinc-800 px-3 py-1.5 rounded-lg transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Вийти
        </button>
      </div>

      {/* Room Code & Invite Card */}
      <div className="terminal-panel rounded-2xl p-5 text-center">
        <div className="text-xs font-mono-tech text-zinc-400 uppercase tracking-widest mb-1">
          Код доступу до бункера
        </div>
        <button
          type="button"
          onClick={copyCode}
          title="Натисніть, щоб скопіювати код"
          className="inline-flex items-center gap-2.5 px-5 py-2 rounded-xl bg-zinc-950/90 border border-amber-500/30 hover:border-amber-400 transition cursor-pointer group"
        >
          <span className="text-3xl sm:text-4xl font-mono-tech font-extrabold tracking-[0.28em] text-amber-400 pl-2">
            {room.code}
          </span>
          {copiedCode ? (
            <Check className="w-4 h-4 text-lime-400" />
          ) : (
            <Copy className="w-4 h-4 text-zinc-500 group-hover:text-amber-300" />
          )}
        </button>

        <button
          type="button"
          onClick={copyInviteLink}
          className={`mt-4 w-full py-3 px-4 rounded-xl font-mono-tech font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition border cursor-pointer ${
            copiedLink
              ? 'bg-lime-500/20 border-lime-400 text-lime-300'
              : 'bg-zinc-900/90 hover:bg-zinc-800 border-zinc-700 text-zinc-100'
          }`}
        >
          {copiedLink ? (
            <>
              <Check className="w-4 h-4 text-lime-400" />
              Посилання скопійовано! Кидай друзям
            </>
          ) : (
            <>
              <Link2 className="w-4 h-4 text-amber-400" />
              Скопіювати посилання на кімнату
            </>
          )}
        </button>
      </div>

      {/* Host Settings */}
      <div className="terminal-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
          <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-wider text-amber-400">
            <ShieldCheck className="w-4 h-4" />
            Параметри бункера
          </div>
          {!room.isHost && (
            <span className="text-[11px] font-mono-tech text-zinc-500">Налаштовує хост</span>
          )}
        </div>

        {/* Bunker Slots */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-zinc-100">Кількість місць у бункері</div>
            <div className="text-xs text-zinc-400">
              Скільки гравців потраплять у фінал{' '}
              {room.settings.bunkerSlotsAuto && (
                <span className="text-lime-400 font-mono-tech">(Авто: ~50%)</span>
              )}
            </div>
          </div>

          {room.isHost ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => adjustSlots(-1)}
                disabled={room.settings.bunkerSlots <= 1}
                className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center text-zinc-200 hover:border-amber-400 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-9 text-center font-mono-tech font-bold text-lg text-amber-400">
                {room.settings.bunkerSlots}
              </span>
              <button
                type="button"
                onClick={() => adjustSlots(1)}
                disabled={room.settings.bunkerSlots >= maxSlots}
                className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center text-zinc-200 hover:border-amber-400 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              {!room.settings.bunkerSlotsAuto && (
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ bunkerSlotsAuto: true })}
                  className="ml-1 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] font-mono-tech text-zinc-300 hover:text-lime-300 cursor-pointer"
                >
                  Авто
                </button>
              )}
            </div>
          ) : (
            <div className="px-3.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 font-mono-tech font-bold text-amber-400">
              {room.settings.bunkerSlots} місць
            </div>
          )}
        </div>

        {/* Game Mode Selector */}
        <div className="space-y-2 pt-2 border-t border-zinc-800/70">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-100">
              <Sliders className="w-4 h-4 text-amber-400" />
              Режим гри
            </div>
            <span className="text-[11px] font-mono-tech text-amber-300">
              {activeModeMeta.badge}
            </span>
          </div>

          {room.isHost ? (
            <div className="grid grid-cols-3 gap-2">
              {GAME_MODES_META.map((m) => {
                const selected = gameMode === m.id;
                const activeClasses =
                  m.id === 'hardcore'
                    ? 'bg-red-500/20 border-red-400 text-red-200 shadow-sm shadow-red-500/15'
                    : m.id === 'madness'
                    ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200 shadow-sm shadow-fuchsia-500/15'
                    : 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm shadow-amber-500/15';

                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ gameMode: m.id })}
                    className={`py-2.5 px-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-0.5 ${
                      selected
                        ? activeClasses
                        : 'bg-zinc-950/80 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    <span className="font-mono-tech font-extrabold text-xs uppercase flex items-center gap-1">
                      {m.id === 'hardcore' && <Flame className="w-3.5 h-3.5 text-red-400" />}
                      {m.id === 'madness' && <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />}
                      {m.title}
                    </span>
                    <span className="text-[10px] text-zinc-400 leading-tight">{m.badge}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-tech text-xs font-bold text-amber-300">
              {gameMode === 'hardcore' && <Flame className="w-3.5 h-3.5 text-red-400" />}
              {gameMode === 'madness' && <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />}
              {activeModeMeta.title} ({activeModeMeta.badge})
            </div>
          )}

          <p className="text-xs text-zinc-400 leading-relaxed">{activeModeMeta.desc}</p>
        </div>

        {/* Custom Cards Constructor */}
        <div className="pt-2 border-t border-zinc-800/70">
          {room.isHost ? (
            <button
              type="button"
              onClick={onOpenCustomCards}
              className={`w-full py-3 px-3.5 rounded-xl border text-left transition flex items-center justify-between gap-3 cursor-pointer ${
                customCount > 0
                  ? 'bg-lime-500/15 hover:bg-lime-500/20 border-lime-400/50 text-lime-200'
                  : 'bg-zinc-950/90 hover:bg-zinc-900 border-zinc-700/90 text-zinc-200'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    customCount > 0
                      ? 'bg-lime-500/20 border-lime-400/50 text-lime-300'
                      : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                  }`}
                >
                  <Wrench className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold truncate">
                    {customCount > 0
                      ? `Активно власних карток: +${customCount}`
                      : customMode === 'off' && customSavedTotal > 0
                      ? `Власні картки вимкнено (збережено ${customSavedTotal})`
                      : 'Конструктор власних карток'}
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {customCount > 0
                      ? customMode === 'priority'
                        ? 'Гарантована роздача гравцям у цій партії'
                        : 'Змішано із загальною базою (2990+ карток)'
                      : 'Додайте власні професії, багаж, локальні жарти чи катастрофи'}
                  </div>
                </div>
              </div>

              <span className="shrink-0 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 font-mono-tech text-[11px] font-bold text-amber-300">
                Відкрити
              </span>
            </button>
          ) : (
            customCount > 0 && (
              <div className="rounded-xl bg-lime-950/35 border border-lime-500/40 p-3 flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-lime-400 shrink-0" />
                <div className="text-xs text-lime-200 leading-snug">
                  <strong>Авторський набір хоста:</strong> у цю гру додано{' '}
                  <strong className="font-mono-tech text-lime-300">+{customCount}</strong> власних
                  карток (тексти приховані від гравців до моменту відкриття!).
                </div>
              </div>
            )
          )}
        </div>

        {/* Turn Reglament Info */}
        <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/90 p-3 flex items-start gap-2.5">
          <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-zinc-300 leading-relaxed">
            <strong className="text-zinc-100 font-mono-tech">Регламент раунду:</strong> кожен гравець ходить <strong>по черзі</strong>, зобов&apos;язаний відкрити рівно <strong>1 картку</strong> за раунд і має{' '}
            <strong>{gameMode === 'hardcore' ? '45 секунд' : '1 хвилину'}</strong> на аргументи
            {gameMode === 'madness' ? ' (та по 3 спецкарти дії!)' : ''}. У фіналі ШІ бункера розрахує, чи виживе обрана команда!
          </div>
        </div>
      </div>

      {/* Players List */}
      <div className="terminal-panel rounded-2xl p-4 sm:p-5 flex-1">
        <div className="flex items-center justify-between mb-3 gap-2">
          <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-wider text-lime-400">
            <Users className="w-4 h-4" />
            Кандидати біля гермодверей ({playerCount})
          </div>
          <span className="text-xs font-mono-tech text-zinc-400">
            {canStart ? 'Готово до запуску!' : `Ще мін. ${4 - playerCount}`}
          </span>
        </div>

        {/* Solo Test / Bot Filler Controls for Host */}
        {room.isHost && playerCount < 16 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/90">
            {playerCount < 4 && (
              <button
                type="button"
                onClick={() => onAddBots(4 - playerCount)}
                className="flex-1 py-2 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-mono-tech text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                Заповнити ботами до 4 (тест гри)
              </button>
            )}
            <button
              type="button"
              onClick={() => onAddBots(1)}
              className="py-2 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-mono-tech text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5 text-lime-400" />
              + 1 бот
            </button>
          </div>
        )}

        <div className="space-y-2">
          {room.players.map((p, idx) => (
            <div
              key={p.id}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border ${
                p.isMe
                  ? 'bg-amber-500/10 border-amber-500/35'
                  : 'bg-zinc-950/70 border-zinc-800/90'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono-tech text-xs text-zinc-500 w-5">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    p.connected ? 'bg-lime-400 shadow-[0_0_6px_#84cc16]' : 'bg-zinc-600'
                  }`}
                  title={p.connected ? 'Онлайн' : 'Тимчасово офлайн'}
                />
                <span className="font-semibold text-sm text-zinc-100 truncate">
                  {p.nickname}
                </span>
                {p.isMe && (
                  <span className="text-[10px] font-mono-tech uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                    Ви
                  </span>
                )}
                {p.isHost && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech uppercase px-1.5 py-0.5 rounded bg-lime-500/15 text-lime-300">
                    <Crown className="w-3 h-3" />
                    Хост
                  </span>
                )}
              </div>

              {room.isHost && !p.isMe && (
                <button
                  type="button"
                  onClick={() => onKickPlayer(p.id)}
                  title="Виключити з кімнати"
                  className="p-1.5 text-zinc-500 hover:text-red-400 transition cursor-pointer"
                >
                  <UserMinus className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Start Game Footer */}
      <div className="sticky bottom-3 pt-1">
        {room.isHost ? (
          <button
            type="button"
            disabled={!canStart || loading}
            onClick={onStartGame}
            className={`w-full py-4 px-5 rounded-2xl font-mono-tech font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2.5 transition shadow-xl ${
              canStart
                ? 'bg-lime-500 hover:bg-lime-400 text-zinc-950 shadow-lime-500/25 cursor-pointer'
                : 'bg-zinc-800 text-zinc-500 border border-zinc-700 cursor-not-allowed'
            }`}
          >
            <Play className="w-4 h-4 fill-current" />
            {canStart
              ? `Почати гру (${playerCount} гравців -> ${room.settings.bunkerSlots} місць)`
              : `Потрібно мінімум 4 гравці (зараз ${playerCount}/4)`}
          </button>
        ) : (
          <div className="w-full py-3.5 px-4 rounded-2xl bg-zinc-900/95 border border-zinc-800 text-center font-mono-tech text-xs text-zinc-300">
            {canStart
              ? 'Очікуємо, поки хост натисне «Почати гру»...'
              : `Очікування гравців (${playerCount}/4 для старту)...`}
          </div>
        )}
      </div>
    </div>
  );
}
