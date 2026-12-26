const KEY = 'clingame.v1';
const EMPTY = { best: { shift: 0, hard: 0 }, xp: 0, shifts: 0, seen: {}, mistakes: [], sound: true, owner: null, guest: false };

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) ?? {};
    return { ...structuredClone(EMPTY), ...d, best: { ...EMPTY.best, ...d.best } };
  } catch { return structuredClone(EMPTY); }
}
export const store = load();
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* без хранилища играем без сохранения */ }
}

// Забыть прогресс игрока на этом устройстве (выход из аккаунта)
export function forget() {
  Object.assign(store, structuredClone(EMPTY), { sound: store.sound });
  save();
}
export function mergeProgress(a, b) {
  const seen = {}, mistakes = [], count = (s) => (s ? s[0] + s[1] : 0);
  for (const id of new Set([...Object.keys(a.seen), ...Object.keys(b.seen)])) {
    const x = a.seen[id], y = b.seen[id];
    seen[id] = [0, 1].map((i) => Math.max(x?.[i] ?? 0, y?.[i] ?? 0));
    // Исправлена ошибка или нет, знает та сторона, где пациента видели больше раз
    if ((count(x) >= count(y) ? a : b).mistakes.includes(id)) mistakes.push(id);
  }
  return {
    seen, mistakes, xp: Math.max(a.xp, b.xp), shifts: Math.max(a.shifts, b.shifts),
    best: { shift: Math.max(a.best.shift, b.best.shift), hard: Math.max(a.best.hard, b.best.hard) },
  };
}
export function merge(remote) {
  if (remote) Object.assign(store, mergeProgress(store, { ...EMPTY, ...remote, best: { ...EMPTY.best, ...remote.best } }));
}

export const RANKS = [
  [0, 'Студент'], [1500, 'Интерн'], [5000, 'Ординатор'], [12000, 'Дежурный врач'], [25000, 'Заведующий отделением'],
];
export function rank(xp) {
  const i = RANKS.findLastIndex(([need]) => xp >= need);
  const next = RANKS[i + 1];
  return { name: RANKS[i][1], next, progress: next ? (xp - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 };
}

export function recordAnswer({ case: c, ok }) {
  const s = (store.seen[c.id] ??= [0, 0]);
  s[ok ? 0 : 1]++;
  store.mistakes = store.mistakes.filter((id) => id !== c.id);
  if (!ok) store.mistakes.push(c.id);
  save();
}
export function recordShift(shift) {
  if (!shift.timed) return false;
  store.shifts++;
  store.xp += shift.score;
  const isBest = shift.score > store.best[shift.mode];
  if (isBest) store.best[shift.mode] = shift.score;
  save();
  return isBest;
}
