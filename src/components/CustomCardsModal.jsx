import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Wrench,
  Sparkles,
  Copy,
  Check,
  Upload,
  ListPlus
} from 'lucide-react';
import {
  CUSTOM_CATEGORIES_META,
  getEmptyCustomPack,
  countCustomCardsInPack
} from '../constants.js';

const DEMO_MEME_PACK = {
  professions: [
    'Головний сомельє гаражного виноробства та наливок',
    'Кризовий менеджер студентського гуртожитку №4',
    'Професійний перемовник із сусідами, які свердлять у неділю о 8 ранку'
  ],
  baggage: [
    'Трилітрова банка маминого борщу, загорнута у фольгу та старий светр (ще гаряча!)',
    'Ноутбук із завантаженими «Героями 3» та двома генераторними павербанками',
    'Пакет із пакетами, синя ізострічка та WD-40 (полагодить усе у Всесвіті)'
  ],
  traits: [
    'Знає пароль від кожного Wi-Fi у радіусі 5 кілометрів',
    'Може переконати будь-кого скинутися на піцу навіть під час ядерної зими'
  ],
  skills: [
    'Вміє заварити смачну вечерю з однієї пачки «Мівіни», плавленого сирка й кип’ятильника',
    'Безпомилково визначає, хто з’їв чужий йогурт у спільному холодильнику'
  ],
  phobias: [
    'Панічний страх голосових повідомлень довше ніж на 3 хвилини'
  ],
  bunkerFeatures: [
    'У кутку стоїть справний мангал із витяжкою та 20 мішками фруктових дров для шашлику'
  ]
};

function formatDisplayItem(item) {
  if (!item) return '';
  if (typeof item === 'string') return item;
  if (item.title && item.description) {
    return `${item.title} | ${item.description} | ${item.destruction || '92%'} | ${item.duration || '2 роки'}`;
  }
  return item.text || item.title || String(item);
}

export default function CustomCardsModal({
  open,
  initialPack,
  initialMode,
  onClose,
  onSave
}) {
  const [pack, setPack] = useState(initialPack || getEmptyCustomPack());
  const [mode, setMode] = useState(initialMode || 'priority');
  const [activeCat, setActiveCat] = useState('professions');
  const [singleText, setSingleText] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    if (open) {
      setPack(initialPack || getEmptyCustomPack());
      setMode(initialMode || 'priority');
      setImportError('');
    }
  }, [open, initialPack, initialMode]);

  if (!open) return null;

  const currentMeta =
    CUSTOM_CATEGORIES_META.find((c) => c.key === activeCat) || CUSTOM_CATEGORIES_META[0];
  const currentList = pack[activeCat] || [];
  const totalCount = countCustomCardsInPack(pack);

  const appendItemsToCategory = (catKey, rawStrings) => {
    const cleaned = rawStrings
      .map((s) => s.trim().replace(/\s+/g, ' ').slice(0, 180))
      .filter((s) => s.length >= 2);
    if (cleaned.length === 0) return;

    setPack((prev) => {
      const existing = (prev[catKey] || []).map(formatDisplayItem);
      const seen = new Set(existing.map((e) => e.toLowerCase()));
      const next = [...existing];
      for (const item of cleaned) {
        if (!seen.has(item.toLowerCase()) && next.length < 100) {
          seen.add(item.toLowerCase());
          next.push(item);
        }
      }
      return { ...prev, [catKey]: next };
    });
  };

  const handleAddSingle = (e) => {
    e.preventDefault();
    if (!singleText.trim()) return;
    appendItemsToCategory(activeCat, [singleText]);
    setSingleText('');
  };

  const handleAddBulk = () => {
    if (!bulkText.trim()) return;
    const lines = bulkText.split(/\r?\n/);
    appendItemsToCategory(activeCat, lines);
    setBulkText('');
    setBulkMode(false);
  };

  const handleRemoveItem = (idx) => {
    setPack((prev) => {
      const copy = [...(prev[activeCat] || [])];
      copy.splice(idx, 1);
      return { ...prev, [activeCat]: copy };
    });
  };

  const handleLoadDemoPack = () => {
    setPack((prev) => {
      const merged = { ...prev };
      for (const [k, demoItems] of Object.entries(DEMO_MEME_PACK)) {
        const existing = (merged[k] || []).map(formatDisplayItem);
        const seen = new Set(existing.map((x) => x.toLowerCase()));
        for (const d of demoItems) {
          if (!seen.has(d.toLowerCase())) {
            existing.push(d);
            seen.add(d.toLowerCase());
          }
        }
        merged[k] = existing;
      }
      return merged;
    });
  };

  const handleClearAll = () => {
    setPack(getEmptyCustomPack());
  };

  const handleExportJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(pack, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleImportJson = async () => {
    setImportError('');
    try {
      const clip = await navigator.clipboard.readText();
      const parsed = JSON.parse(clip);
      const next = getEmptyCustomPack();
      for (const { key } of CUSTOM_CATEGORIES_META) {
        if (Array.isArray(parsed?.[key])) {
          next[key] = parsed[key].map(formatDisplayItem).filter((s) => s.length >= 2);
        }
      }
      setPack(next);
    } catch {
      setImportError('Буфер обміну не містить валідного JSON-набору карток.');
    }
  };

  const handleSave = () => {
    onSave(pack, mode);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#0d1219] border border-amber-500/40 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800 bg-zinc-950/70">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-amber-400" />
            <div>
              <div className="font-mono-tech text-xs uppercase tracking-wider text-amber-300 font-bold">
                Конструктор власних карток ({totalCount} додано)
              </div>
              <div className="text-[11px] text-zinc-400">
                Зберігається у вашому браузері • Інші гравці не бачать картки до роздачі!
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Deal Mode Selector */}
          <div className="space-y-1.5">
            <div className="text-xs font-mono-tech uppercase text-zinc-400">
              Як роздавати ваші картки у партії:
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'priority', label: 'Пріоритет', sub: 'Точно випадуть у грі' },
                { id: 'mix', label: 'Мікс із базою', sub: 'Рідкісні пасхалки' },
                { id: 'off', label: 'Вимкнено', sub: 'Тільки стандартні' }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    mode === m.id
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-zinc-950/80 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <div className="font-mono-tech text-xs font-bold">{m.label}</div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">{m.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Presets / Export / Import */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadDemoPack}
              className="px-3 py-1.5 rounded-lg bg-lime-500/15 hover:bg-lime-500/25 border border-lime-500/35 text-lime-300 font-mono-tech text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              + Додати приклад фанових карток
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              disabled={totalCount === 0}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-mono-tech text-[11px] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              {copiedJson ? <Check className="w-3.5 h-3.5 text-lime-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedJson ? 'JSON скопійовано' : 'Експорт'}
            </button>

            <button
              type="button"
              onClick={handleImportJson}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-mono-tech text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Імпорт з буфера
            </button>

            {totalCount > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="ml-auto px-2.5 py-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/40 border border-red-800/50 text-red-300 font-mono-tech text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Очистити все
              </button>
            )}
          </div>

          {importError && (
            <div className="rounded-lg bg-red-500/15 border border-red-500/40 px-3 py-2 text-xs text-red-300">
              {importError}
            </div>
          )}

          {/* Category Selector Pills */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {CUSTOM_CATEGORIES_META.map((cat) => {
              const cnt = (pack[cat.key] || []).length;
              const isActive = activeCat === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveCat(cat.key)}
                  className={`px-2.5 py-1.5 rounded-lg font-mono-tech text-xs border transition cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-amber-500 text-zinc-950 border-amber-400 font-bold'
                      : 'bg-zinc-900/90 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <span>{cat.label}</span>
                  {cnt > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded text-[10px] ${
                        isActive ? 'bg-zinc-950/30 text-zinc-950' : 'bg-lime-500/20 text-lime-300'
                      }`}
                    >
                      {cnt}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Add Card Input / Bulk Input */}
          <div className="rounded-2xl bg-zinc-950/90 border border-zinc-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-tech text-amber-300 font-semibold">
                Додати у «{currentMeta.label}»
              </span>
              <button
                type="button"
                onClick={() => setBulkMode((v) => !v)}
                className="text-[11px] font-mono-tech text-zinc-400 hover:text-lime-300 inline-flex items-center gap-1 underline cursor-pointer"
              >
                <ListPlus className="w-3.5 h-3.5" />
                {bulkMode ? 'По одній картці' : 'Вставити списком'}
              </button>
            </div>

            {bulkMode ? (
              <div className="space-y-2">
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={`Вставте кілька варіантів (кожен із нового рядка):\n${currentMeta.placeholder}`}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-700 focus:border-amber-400 focus:outline-none p-3 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600"
                />
                <button
                  type="button"
                  onClick={handleAddBulk}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-mono-tech text-xs font-bold cursor-pointer"
                >
                  Додати всі рядки в «{currentMeta.label}»
                </button>
              </div>
            ) : (
              <form onSubmit={handleAddSingle} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={180}
                  value={singleText}
                  onChange={(e) => setSingleText(e.target.value)}
                  placeholder={currentMeta.placeholder}
                  className="flex-1 rounded-xl bg-zinc-900 border border-zinc-700 focus:border-amber-400 focus:outline-none px-3.5 py-2.5 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600"
                />
                <button
                  type="submit"
                  className="shrink-0 py-2.5 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-mono-tech text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Додати
                </button>
              </form>
            )}
          </div>

          {/* Current Category Items List */}
          <div className="space-y-1.5">
            <div className="text-xs font-mono-tech text-zinc-400">
              Ваші картки в категорії «{currentMeta.label}» ({currentList.length}):
            </div>
            {currentList.length === 0 ? (
              <div className="rounded-xl bg-zinc-950/50 border border-zinc-800/70 py-5 text-center text-xs text-zinc-500 font-mono-tech">
                У цій категорії ще немає власних карток — роздаватимуться стандартні картки бази.
              </div>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {currentList.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs text-zinc-100"
                  >
                    <span className="leading-snug break-words">{formatDisplayItem(item)}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      className="p-1 text-zinc-500 hover:text-red-400 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Save Bar */}
        <div className="p-4 border-t border-zinc-800 bg-zinc-950/90 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-300 font-mono-tech text-xs font-semibold cursor-pointer"
          >
            Скасувати
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-3 px-4 rounded-xl bg-lime-500 hover:bg-lime-400 text-zinc-950 font-mono-tech text-xs sm:text-sm font-extrabold uppercase tracking-wider cursor-pointer shadow-lg shadow-lime-500/20"
          >
            Зберегти набір ({mode === 'off' ? 'вимкнено' : `${totalCount} карток`})
          </button>
        </div>
      </div>
    </div>
  );
}
