export const TRAIT_META = [
  { key: 'profession', label: 'Професія', code: 'ПРФ' },
  { key: 'biology', label: 'Біологія', code: 'БІО' },
  { key: 'health', label: "Здоров'я", code: 'МЕД' },
  { key: 'physique', label: 'Статура', code: 'ФІЗ' },
  { key: 'hobby', label: 'Хобі', code: 'ХОБ' },
  { key: 'skill', label: 'Навичка', code: 'НАВ' },
  { key: 'phobia', label: 'Фобія', code: 'ФОБ' },
  { key: 'baggage', label: 'Багаж', code: 'БАГ' },
  { key: 'trait', label: 'Риса / Факт', code: 'ФКТ' }
];

export const GAME_MODES_META = [
  {
    id: 'classic',
    title: 'Класика',
    badge: 'Стандарт',
    desc: 'Збалансовані правила: 1 хв на хід, 2 спецкарти дії, класичний розрахунок виживання.'
  },
  {
    id: 'hardcore',
    title: 'Хардкор',
    badge: '45 сек • Суворо',
    desc: 'Екстремальні катастрофи (90%+), аварійні бункери, мінімум здорових і жорсткий ШІ без поблажок.'
  },
  {
    id: 'madness',
    title: 'Безумство',
    badge: '3 спецкарти • Хаос',
    desc: 'Більше іронічних професій, кумедного багажу, 4 особливості бункера, 3 спецкарти дії та чорний гумор ШІ.'
  }
];

export const CUSTOM_CATEGORIES_META = [
  { key: 'professions', label: 'Професії', placeholder: 'Напр.: Головний дегустатор шаурми на вокзалі' },
  { key: 'baggage', label: 'Багаж', placeholder: 'Напр.: Трилітрова банка маминого борщу та 2 ложки' },
  { key: 'health', label: "Здоров'я / Хвороби", placeholder: 'Напр.: Алергія на ранкові дзвінки та роботу' },
  { key: 'traits', label: 'Риси / Факти', placeholder: 'Напр.: Заборгував пів кімнати по 200 грн до катастрофи' },
  { key: 'phobias', label: 'Фобії', placeholder: 'Напр.: Панічний страх залишитися без Wi-Fi' },
  { key: 'skills', label: 'Навички', placeholder: 'Напр.: Вміє відкривати пляшку будь-чим за 2 секунди' },
  { key: 'hobbies', label: 'Хобі', placeholder: 'Напр.: Сперечатися в коментарях до 4-ї ранку' },
  { key: 'physique', label: 'Статура', placeholder: 'Напр.: Кібер-атлет після тижня на городі у бабусі' },
  { key: 'biology', label: 'Біологія', placeholder: 'Напр.: Чоловік, 25 років, фертильний (ген шаленої удачі)' },
  { key: 'bunkerFeatures', label: 'Особливості бункера', placeholder: 'Напр.: У кутку стоїть автомат із безкоштовною шаурмою' },
  {
    key: 'catastrophes',
    label: 'Катастрофи',
    placeholder: 'Назва | Опис загрози | 95% | 2 роки'
  }
];

const CUSTOM_PACK_STORAGE_KEY = 'bunker_ua_custom_cards_v1';
const CUSTOM_MODE_STORAGE_KEY = 'bunker_ua_custom_mode_v1';

export function getEmptyCustomPack() {
  return {
    professions: [],
    biology: [],
    health: [],
    physique: [],
    hobbies: [],
    skills: [],
    phobias: [],
    baggage: [],
    traits: [],
    catastrophes: [],
    bunkerFeatures: []
  };
}

export function loadSavedCustomPack() {
  try {
    const raw = localStorage.getItem(CUSTOM_PACK_STORAGE_KEY);
    if (!raw) return getEmptyCustomPack();
    const parsed = JSON.parse(raw);
    const pack = getEmptyCustomPack();
    for (const { key } of CUSTOM_CATEGORIES_META) {
      if (Array.isArray(parsed?.[key])) {
        pack[key] = parsed[key];
      }
    }
    return pack;
  } catch {
    return getEmptyCustomPack();
  }
}

export function saveCustomPackToStorage(pack) {
  try {
    localStorage.setItem(CUSTOM_PACK_STORAGE_KEY, JSON.stringify(pack));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedCustomMode() {
  try {
    const m = localStorage.getItem(CUSTOM_MODE_STORAGE_KEY);
    return ['priority', 'mix', 'off'].includes(m) ? m : 'priority';
  } catch {
    return 'priority';
  }
}

export function saveCustomModeToStorage(mode) {
  try {
    localStorage.setItem(CUSTOM_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore
  }
}

export function countCustomCardsInPack(pack) {
  if (!pack) return 0;
  return CUSTOM_CATEGORIES_META.reduce(
    (acc, { key }) => acc + (Array.isArray(pack[key]) ? pack[key].length : 0),
    0
  );
}

export function playTerminalSound(kind = 'beep') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === 'alarm') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.linearRampToValueAtTime(320, now + 0.28);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (kind === 'reveal') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.setValueAtTime(880, now + 0.07);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.18);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(740, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    }
  } catch {
    // Audio context may be blocked before user interaction
  }
}
