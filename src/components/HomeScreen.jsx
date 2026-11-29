import React, { useState, useEffect } from 'react';
import { Radiation, ShieldAlert, PlusCircle, LogIn, Terminal, Wifi, WifiOff } from 'lucide-react';

export default function HomeScreen({
  initialNickname,
  inviteCode,
  connected,
  loading,
  error,
  onCreateRoom,
  onJoinRoom
}) {
  const [nickname, setNickname] = useState(initialNickname || '');
  const [roomCode, setRoomCode] = useState(inviteCode || '');
  const [mode, setMode] = useState(inviteCode ? 'join' : 'create');

  useEffect(() => {
    if (inviteCode) {
      setRoomCode(inviteCode.toUpperCase());
      setMode('join');
    }
  }, [inviteCode]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mode === 'create') {
      onCreateRoom(nickname);
    } else {
      onJoinRoom(roomCode, nickname);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-6 sm:py-10 max-w-md mx-auto">
      {/* Top Terminal Status */}
      <div className="flex items-center justify-between text-xs font-mono-tech text-zinc-400 border-b border-zinc-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-amber-400" />
          <span>SYS.BUNKER-UA // v2.4</span>
        </div>
        <div className="flex items-center gap-1.5">
          {connected ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-lime-400" />
              <span className="text-lime-400">ОНЛАЙН</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-red-400" />
              <span className="text-red-400">З&apos;ЄДНАННЯ...</span>
            </>
          )}
        </div>
      </div>

      {/* Main Card */}
      <div className="my-auto py-6">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 mb-3 shadow-lg shadow-amber-500/10">
            <Radiation className="w-9 h-9 text-amber-400 animate-[spin_18s_linear_infinite]" />
          </div>
          <div className="font-mono-tech text-[11px] tracking-[0.25em] text-amber-400/90 uppercase mb-1">
            Термінал розподілу місць
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-zinc-100 font-mono-tech">
            БУНКЕР
          </h1>
          <p className="text-sm text-zinc-400 mt-2 max-w-xs mx-auto leading-relaxed">
            Світ на межі знищення. Доведи іншим, що саме твоя картка потрібна для виживання людства.
          </p>
        </div>

        {inviteCode && (
          <div className="mb-4 rounded-xl bg-lime-500/10 border border-lime-500/30 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-lime-200">
            <ShieldAlert className="w-4 h-4 text-lime-400 shrink-0" />
            <span>
              Ви відкрили запрошення до бункера{' '}
              <strong className="font-mono-tech text-lime-300">#{inviteCode}</strong>. Введіть нікнейм, щоб увійти!
            </span>
          </div>
        )}

        <div className="terminal-panel rounded-2xl p-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-950/90 rounded-xl border border-zinc-800/80 mb-5">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`py-2.5 px-3 rounded-lg text-xs font-mono-tech font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === 'create'
                  ? 'bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              Створити
            </button>
            <button
              type="button"
              onClick={() => setMode('join')}
              className={`py-2.5 px-3 rounded-lg text-xs font-mono-tech font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === 'join'
                  ? 'bg-lime-500 text-zinc-950 shadow-md shadow-lime-500/20'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <LogIn className="w-4 h-4" />
              За кодом
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono-tech uppercase tracking-wider text-zinc-400 mb-1.5">
                Ваш позивний (нікнейм)
              </label>
              <input
                type="text"
                maxLength={20}
                required
                placeholder="Напр. Сталкер, Док, Богдан..."
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full rounded-xl bg-zinc-950/90 border border-zinc-700/80 focus:border-amber-400 focus:outline-none px-4 py-3 text-base text-zinc-100 placeholder:text-zinc-600 transition"
              />
            </div>

            {mode === 'join' && (
              <div>
                <label className="block text-xs font-mono-tech uppercase tracking-wider text-zinc-400 mb-1.5">
                  Код бункера (4–6 символів)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  placeholder="Напр. K7M4P"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  className="w-full rounded-xl bg-zinc-950/90 border border-zinc-700/80 focus:border-lime-400 focus:outline-none px-4 py-3 text-lg font-mono-tech tracking-[0.25em] uppercase text-center text-lime-300 placeholder:text-zinc-700 placeholder:tracking-normal transition"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !connected}
              className={`w-full py-3.5 px-4 rounded-xl font-mono-tech font-bold text-sm uppercase tracking-wider transition shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                mode === 'create'
                  ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-amber-500/20'
                  : 'bg-lime-500 hover:bg-lime-400 text-zinc-950 shadow-lime-500/20'
              }`}
            >
              {loading
                ? 'Обробка запиту...'
                : mode === 'create'
                ? 'Створити кімнату'
                : 'Приєднатися до бункера'}
            </button>
          </form>
        </div>

        {/* Quick Game Rules Hint */}
        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-zinc-900/60 border border-zinc-800/80 p-2.5">
            <div className="font-mono-tech text-amber-400 font-bold text-sm">4–16</div>
            <div className="text-[11px] text-zinc-400 mt-0.5">гравців у партії</div>
          </div>
          <div className="rounded-xl bg-zinc-900/60 border border-zinc-800/80 p-2.5">
            <div className="font-mono-tech text-lime-400 font-bold text-sm">2990+</div>
            <div className="text-[11px] text-zinc-400 mt-0.5">унікальних карток</div>
          </div>
          <div className="rounded-xl bg-zinc-900/60 border border-zinc-800/80 p-2.5">
            <div className="font-mono-tech text-red-400 font-bold text-sm">ТАЄМНЕ</div>
            <div className="text-[11px] text-zinc-400 mt-0.5">голосування</div>
          </div>
        </div>
      </div>

      <footer className="text-center text-[11px] font-mono-tech text-zinc-600 pt-2">
        АВТОЗБЕРЕЖЕННЯ СЕСІЇ АКТИВНЕ // ПІДТРИМКА СМАРТФОНІВ
      </footer>
    </div>
  );
}
