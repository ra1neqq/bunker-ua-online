import React, { useState, useEffect } from 'react';
import {
  Vote,
  AlertOctagon,
  CheckCircle2,
  Skull,
  Terminal,
  Gavel,
  Check,
  Mic
} from 'lucide-react';

export default function VotingPanel({
  room,
  me,
  onStartVoting,
  onCastVote,
  onForceFinishVoting
}) {
  const [selectedCandidate, setSelectedCandidate] = useState('');
  const voting = room.voting;

  useEffect(() => {
    if (voting?.myVoteTargetId) {
      setSelectedCandidate(voting.myVoteTargetId);
    } else {
      setSelectedCandidate('');
    }
  }, [voting?.stage, voting?.myVoteTargetId, room.round]);

  const isVotingActive = room.phase === 'voting' && Boolean(voting);
  const canVote =
    isVotingActive &&
    Boolean(me?.alive) &&
    voting.eligibleVoters.includes(me.id);
  const alreadyVoted = Boolean(voting?.myVoteTargetId);

  const turn = room.turn;
  const turnsCompletedCount = turn ? turn.completedIds.length : 0;
  const turnsTotalCount = turn ? turn.order.length : 0;
  const allTurnsDone = Boolean(turn?.allDone);

  return (
    <div className="space-y-4">
      {/* Active Voting Block */}
      {isVotingActive ? (
        <div className="terminal-panel-red rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-red-500/30 pb-3">
            <div className="flex items-center gap-2">
              <AlertOctagon className="w-5 h-5 text-red-400 animate-pulse shrink-0" />
              <div>
                <div className="font-mono-tech text-xs uppercase tracking-wider text-red-300 font-bold">
                  {voting.stage === 2
                    ? 'ДРУГИЙ ТУР // НІЧИЯ МІЖ ЛІДЕРАМИ!'
                    : `РАУНД ${room.round} // ТАЄМНЕ ГОЛОСУВАННЯ`}
                </div>
                <div className="text-xs text-zinc-300">
                  {voting.stage === 2
                    ? 'Оберіть кандидата на виліт виключно серед лідерів 1-го туру'
                    : 'Голосування таємне: ніхто не бачить ваш вибір'}
                </div>
              </div>
            </div>

            <div className="px-2.5 py-1 rounded-lg bg-red-500/20 border border-red-500/40 font-mono-tech text-xs font-bold text-red-200 shrink-0">
              {voting.votedPlayerIds.length} / {voting.eligibleVoters.length}
            </div>
          </div>

          {/* Stage 1 Tie Notice */}
          {voting.stage === 2 && voting.previousTally && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200 space-y-1">
              <div className="font-mono-tech font-bold uppercase text-amber-300">
                Підсумки 1-го туру (нічия):
              </div>
              <div className="flex flex-wrap gap-2 pt-0.5">
                {voting.previousTally.map((item) => (
                  <span
                    key={item.playerId}
                    className="px-2 py-0.5 rounded bg-zinc-900/90 border border-zinc-700 font-mono-tech text-[11px]"
                  >
                    {item.nickname}: <strong>{item.count}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Candidates List */}
          <div className="space-y-2">
            <div className="text-xs font-mono-tech uppercase text-zinc-300">
              Кандидати на вигнання з бункера:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {voting.candidates.map((candId) => {
                const cand = room.players.find((p) => p.id === candId);
                if (!cand) return null;
                const isSelected = selectedCandidate === cand.id;
                const isMyVote = voting.myVoteTargetId === cand.id;

                return (
                  <button
                    key={cand.id}
                    type="button"
                    disabled={!canVote || alreadyVoted}
                    onClick={() => setSelectedCandidate(cand.id)}
                    className={`p-3.5 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                      isMyVote
                        ? 'bg-red-500/30 border-red-400 text-white'
                        : isSelected
                        ? 'bg-red-500/20 border-red-400 text-red-100'
                        : 'bg-zinc-950/80 border-zinc-800 text-zinc-200 hover:border-red-500/50'
                    } ${canVote && !alreadyVoted ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">
                        {cand.nickname} {cand.isMe ? '(Ви)' : ''}
                      </div>
                      <div className="text-[11px] text-zinc-400 font-mono-tech">
                        Відкрито карток: {cand.revealedCount}/{cand.totalTraits}
                      </div>
                    </div>

                    {(isSelected || isMyVote) && (
                      <Check className="w-4 h-4 text-red-300 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Vote Action / Status */}
          {canVote ? (
            alreadyVoted ? (
              <div className="rounded-xl bg-lime-500/15 border border-lime-500/35 px-4 py-3 flex items-center gap-2 text-xs text-lime-200 font-mono-tech">
                <CheckCircle2 className="w-4 h-4 text-lime-400 shrink-0" />
                Ваш таємний голос зараховано! Очікуємо решту живих гравців...
              </div>
            ) : (
              <button
                type="button"
                disabled={!selectedCandidate}
                onClick={() => onCastVote(selectedCandidate)}
                className="w-full py-3.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-mono-tech font-extrabold text-xs sm:text-sm uppercase tracking-wider transition shadow-lg shadow-red-600/25 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {selectedCandidate
                  ? `Проголосувати проти: ${
                      room.players.find((p) => p.id === selectedCandidate)?.nickname || ''
                    }`
                  : 'Оберіть кандидата зі списку вище'}
              </button>
            )
          ) : (
            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 px-4 py-3 text-xs text-zinc-400 font-mono-tech">
              {!me?.alive
                ? 'Вигнані гравці спостерігають за голосуванням без права голосу.'
                : 'У цьому турі ваше право голосу заблоковано спецкартою.'}
            </div>
          )}

          {/* Who already voted */}
          <div className="pt-2 border-t border-red-500/20">
            <div className="text-[11px] font-mono-tech text-zinc-400 mb-1.5">
              Статус бюлетенів:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {voting.eligibleVoters.map((vid) => {
                const vp = room.players.find((p) => p.id === vid);
                const done = voting.votedPlayerIds.includes(vid);
                return (
                  <span
                    key={vid}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono-tech border ${
                      done
                        ? 'bg-lime-500/15 border-lime-500/35 text-lime-300'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                    }`}
                  >
                    {vp?.nickname}: {done ? '✓' : '...'}
                  </span>
                );
              })}
            </div>
          </div>

          {room.isHost && (
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={onForceFinishVoting}
                className="text-[11px] font-mono-tech text-zinc-400 hover:text-red-300 underline cursor-pointer"
              >
                {voting.votedPlayerIds.length > 0
                  ? 'Підбити підсумки достроково (якщо хтось AFK)'
                  : 'Скасувати голосування'}
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Discussion Phase Voting Control */
        <div className="terminal-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-wider text-red-400">
              <Vote className="w-4 h-4" />
              Система вигнання // Раунд {room.round}
            </div>
            <span className="text-xs font-mono-tech text-zinc-400">
              Треба вигнати ще:{' '}
              <strong className="text-red-400">
                {Math.max(0, room.players.filter((p) => p.alive).length - room.settings.bunkerSlots)}
              </strong>
            </span>
          </div>

          {!allTurnsDone ? (
            <div className="rounded-xl bg-zinc-950/85 border border-zinc-800 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono-tech">
                <span className="flex items-center gap-1.5 text-amber-300">
                  <Mic className="w-3.5 h-3.5 animate-pulse" />
                  Тривають почергові виступи (по 1 хв)
                </span>
                <span className="text-zinc-400">
                  {turnsCompletedCount} / {turnsTotalCount} виступили
                </span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Зараз хід гравця <strong className="text-zinc-200">{turn?.currentNickname}</strong>. Голосування розблокується автоматично, щойно кожен відкриє свою 1 картку в цьому раунді.
              </p>
              {room.isHost && (
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onStartVoting(true)}
                    className="text-[11px] font-mono-tech text-zinc-500 hover:text-red-300 underline cursor-pointer"
                  >
                    Екстрено розпочати голосування зараз (авто-відкриття решти)
                  </button>
                </div>
              )}
            </div>
          ) : room.isHost ? (
            <button
              type="button"
              onClick={() => onStartVoting(false)}
              className="w-full py-3.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-mono-tech font-extrabold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition shadow-lg shadow-red-600/25 animate-vote-pulse cursor-pointer"
            >
              <Gavel className="w-4 h-4" />
              Усі виступили — Запустити таємне голосування!
            </button>
          ) : (
            <div className="rounded-xl bg-red-950/35 border border-red-500/35 px-3.5 py-3 text-xs font-mono-tech text-red-200 text-center">
              Усі відкрили по 1 картці! Очікуємо запуску голосування хостом...
            </div>
          )}
        </div>
      )}

      {/* Last Vote Result Summary */}
      {room.lastVoteResult && !isVotingActive && (
        <div className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-mono-tech uppercase text-amber-400">
            <Skull className="w-4 h-4 text-red-400" />
            Останній протокол голосування (Раунд {room.lastVoteResult.round})
          </div>
          <p className="text-sm font-semibold text-zinc-100">{room.lastVoteResult.message}</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {room.lastVoteResult.tally.map((t) => (
              <span
                key={t.playerId}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono-tech border ${
                  t.playerId === room.lastVoteResult.exiledPlayerId
                    ? 'bg-red-500/20 border-red-500/40 text-red-200 font-bold'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                }`}
              >
                {t.nickname}: {t.count}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Terminal Event Log */}
      <div className="terminal-panel rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-wider text-amber-400 border-b border-zinc-800 pb-2">
          <Terminal className="w-4 h-4" />
          Бортовий журнал термінала
        </div>

        <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1 font-mono-tech text-xs">
          {room.logs.length === 0 ? (
            <div className="text-zinc-500 py-2">Записів ще немає...</div>
          ) : (
            room.logs.map((entry) => (
              <div
                key={entry.id}
                className={`px-2.5 py-1.5 rounded-lg border leading-relaxed ${
                  entry.type === 'alert'
                    ? 'bg-red-500/10 border-red-500/30 text-red-200'
                    : entry.type === 'special'
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    : entry.type === 'reveal'
                    ? 'bg-lime-500/10 border-lime-500/25 text-lime-200'
                    : entry.type === 'vote'
                    ? 'bg-red-950/40 border-red-800/40 text-red-300'
                    : 'bg-zinc-950/70 border-zinc-800/70 text-zinc-300'
                }`}
              >
                <span className="text-zinc-500 mr-2">[{entry.time}]</span>
                <span>{entry.text}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
