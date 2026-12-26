const KEY = 'clingame.v1';
const EMPTY = { best: { shift: 0, hard: 0 }, xp: 0, shifts: 0, seen: {}, mistakes: [], sound: true };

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
