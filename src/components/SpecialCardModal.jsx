import React, { useState } from 'react';
import { X, Zap, Check } from 'lucide-react';

export default function SpecialCardModal({ card, players, meId, onClose, onConfirm }) {
  if (!card) return null;

  let eligibleTargets = [];
  if (card.targetType === 'any_alive') {
    eligibleTargets = players.filter((p) => p.alive);
  } else if (card.targetType === 'other_alive') {
    eligibleTargets = players.filter((p) => p.alive && p.id !== meId);
  } else if (card.targetType === 'exiled_or_none') {
    eligibleTargets = players.filter((p) => !p.alive);
  }

  const [selectedId, setSelectedId] = useState(eligibleTargets[0]?.id || '');

  const handleActivate = () => {
    onConfirm(card.id, selectedId || null);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#0e131a] border border-amber-500/40 p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2 font-mono-tech text-xs uppercase tracking-wider text-amber-400">
            <Zap className="w-4 h-4" />
            Активація Спецкарти
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <h3 className="text-lg font-bold text-zinc-100">{card.title}</h3>
          <p className="text-xs text-zinc-300 mt-1 leading-relaxed">{card.description}</p>
        </div>

        {eligibleTargets.length > 0 ? (
          <div className="space-y-2">
            <div className="text-xs font-mono-tech uppercase text-zinc-400">
              Оберіть ціль дії:
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {eligibleTargets.map((p) => {
                const isSelected = selectedId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-zinc-950/80 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <span className="font-semibold text-sm">
                      {p.nickname} {p.id === meId ? '(Ви)' : ''}
                    </span>
                    {isSelected && <Check className="w-4 h-4 text-amber-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        ) : card.targetType === 'exiled_or_none' ? (
          <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-3 text-xs text-zinc-300">
            Вигнаних гравців ще немає — спецкарта автоматично відкриє для вас випадковий трофей зі складу бункера!
          </div>
        ) : null}

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-300 font-mono-tech text-xs font-semibold cursor-pointer"
          >
            Скасувати
          </button>
          <button
            type="button"
            onClick={handleActivate}
            disabled={
              (card.targetType === 'any_alive' || card.targetType === 'other_alive') && !selectedId
            }
            className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-mono-tech text-xs font-extrabold uppercase tracking-wider disabled:opacity-40 cursor-pointer"
          >
            Підтвердити дію
          </button>
        </div>
      </div>
    </div>
  );
}
