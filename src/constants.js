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
