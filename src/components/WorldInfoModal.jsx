import React from 'react';
import { X, Radiation, Shield, Flame, Clock, Layers, PackageCheck, Cpu } from 'lucide-react';

export default function WorldInfoModal({ open, onClose, catastrophe, bunker, settings }) {
  if (!open || !catastrophe || !bunker) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#0e131a] border border-amber-500/35 shadow-2xl p-5 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="font-mono-tech text-xs uppercase tracking-widest text-amber-400 flex items-center gap-2">
            <Radiation className="w-4 h-4" />
            Секретне Досьє // Умови Виживання
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Catastrophe Block */}
        <div className="rounded-2xl bg-red-950/25 border border-red-500/35 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono-tech uppercase tracking-wider px-2 py-0.5 rounded bg-red-500/20 text-red-300">
              Глобальна Катастрофа
            </span>
            <div className="flex items-center gap-2 text-xs font-mono-tech">
              <span className="inline-flex items-center gap-1 text-red-300">
                <Flame className="w-3.5 h-3.5" />
                Руйнування: <strong>{catastrophe.destruction}</strong>
              </span>
            </div>
          </div>

          <h2 className="text-lg sm:text-xl font-extrabold text-zinc-100 leading-snug">
            {catastrophe.title}
          </h2>

          <p className="text-sm text-zinc-300 leading-relaxed">{catastrophe.description}</p>

          <div className="pt-2 border-t border-red-500/20 flex items-center justify-between text-xs font-mono-tech">
            <span className="text-zinc-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              Обов&apos;язковий строк ізоляції:
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-bold">
              {catastrophe.duration}
            </span>
          </div>
        </div>

        {/* Bunker Block */}
        <div className="rounded-2xl bg-lime-950/15 border border-lime-500/30 p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono-tech uppercase tracking-wider px-2 py-0.5 rounded bg-lime-500/20 text-lime-300 flex items-center gap-1">
              <Shield className="w-3.5 h-3.5" />
              Характеристика Бункера
            </span>
            <span className="text-xs font-mono-tech text-lime-300 font-bold">
              Місць: {settings?.bunkerSlots}
            </span>
          </div>

          <div className="flex items-start gap-2.5">
            <Layers className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
            <div>
              <div className="text-xs font-mono-tech text-zinc-400">Об&apos;єкт та площа</div>
              <div className="text-sm font-semibold text-zinc-100">
                <span className="text-amber-300 font-mono-tech mr-1.5">[{bunker.area}]</span>
                {bunker.title}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <PackageCheck className="w-4 h-4 text-lime-400 shrink-0 mt-1" />
            <div className="space-y-1">
              <div className="text-xs font-mono-tech text-zinc-400">Запаси та життєзабезпечення</div>
              {bunker.resources.map((res, i) => (
                <div key={i} className="text-sm text-zinc-200 leading-snug">
                  • {res}
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Cpu className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
            <div className="w-full space-y-1.5">
              <div className="text-xs font-mono-tech text-zinc-400">
                Особливості та оснащення бункера ({bunker.features.length})
              </div>
              <ul className="space-y-1.5">
                {bunker.features.map((feat, i) => (
                  <li
                    key={i}
                    className="text-xs sm:text-sm text-zinc-200 bg-zinc-900/80 border border-zinc-800 rounded-xl px-3 py-2 leading-snug"
                  >
                    {feat}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-mono-tech font-bold text-xs uppercase tracking-wider transition cursor-pointer"
        >
          Зрозуміло — До столу переговорів
        </button>
      </div>
    </div>
  );
}
