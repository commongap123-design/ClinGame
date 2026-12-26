// Пиксельная графика: значки отделений и портреты пациентов.
const ICONS = {
  heart: ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'],
  brain: ['..##.##..', '.###.###.', '##.#.#.##', '####.####', '#.##.##.#', '####.####', '.##.#.##.', '..#...#..'],
  virus: ['#...#...#', '.#.###.#.', '..#####..', '.##.####.', '#####.###', '.###.###.', '..#####..', '.#.###.#.', '#...#...#'],
  scalpel: ['.......##', '......###', '.....###.', '....###..', '...##....', '..##.....', '.##......', '##.......'],
  kidney: ['.##...##.', '####.####', '###...###', '##.#.#.##', '###.#.###', '####.####', '.##.#.##.', '....#....', '....#....'],
  drop: ['....#....', '...###...', '...###...', '..#####..', '.#######.', '.##.####.', '.##.####.', '..#####..', '...###...'],
  life: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
};
const cells = (name) => ICONS[name].flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '#' ? [[x, y]] : [])));

export function icon(name) {
  const w = ICONS[name][0].length, h = ICONS[name].length;
  const d = cells(name).map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('');
  return `<svg class="px" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}" fill="currentColor"/></svg>`;
}
export function drawIcon(g, name, cx, cy, s) {
  const w = ICONS[name][0].length, h = ICONS[name].length;
  for (const [x, y] of cells(name)) g.fillRect(cx + (x - w / 2) * s, cy + (y - h / 2) * s, s, s);
}

const SKIN = ['#f3c9a5', '#e0a87e', '#f7d7bd', '#b97a50', '#8a5638'];
const HAIR = ['#1d1a26', '#4a2c1e', '#8c4f2a', '#d89a45', '#2f2238'];
const SHIRT = ['#4fbf4a', '#e2574c', '#3f8fe0', '#d765c4', '#e8b23a', '#2fb3a6', '#ef8640'];

export function lookOf(c) {
  let h = 7;
  for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pick = (a, k) => a[(h >>> k) % a.length];
  const old = c.age >= 60, man = c.sex === 'м';
  return {
    skin: pick(SKIN, 2), shirt: pick(SHIRT, 6), hair: old ? '#c9c7d6' : pick(HAIR, 9),
    long: !man, bald: man && c.age > 50 && (h >>> 5) % 3 === 0,
    beard: man && c.age > 24 && (h >>> 11) % 3 === 0, glasses: (h >>> 14) % 4 === 0, fever: c.fever,
  };
}
export const shade = (hex, k) => '#' + [1, 3, 5].map((i) =>
  Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');

const cache = new Map();
export function portrait(c) {
  if (cache.has(c.id)) return cache.get(c.id);
  const L = lookOf(c), cv = document.createElement('canvas');
  cv.width = cv.height = 16;
  const g = cv.getContext('2d');
  const r = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const dark = shade(L.skin, .8);
  if (L.long) r(shade(L.hair, .8), 3, 3, 10, 10);
  r(dark, 6, 11, 4, 3);
  r(L.shirt, 2, 13, 12, 3); r(shade(L.shirt, .8), 12, 13, 2, 3); r('#fff', 7, 13, 2, 1);
  r(L.skin, 4, 3, 8, 9); r(dark, 3, 7, 1, 2); r(dark, 12, 7, 1, 2);
  if (L.fever) { g.globalAlpha = .55; r('#ff3d4d', 4, 4, 8, 2); r('#ff3d4d', 4, 9, 2, 1); r('#ff3d4d', 10, 9, 2, 1); g.globalAlpha = 1; }
  if (!L.bald) { r(L.hair, 4, 1, 8, 2); r(L.hair, 3, 2, 10, 2); r(L.hair, 3, 4, 1, L.long ? 8 : 2); r(L.hair, 12, 4, 1, L.long ? 8 : 2); r(shade(L.hair, 1.25), 5, 1, 3, 1); }
  else { r(L.hair, 3, 5, 1, 2); r(L.hair, 12, 5, 1, 2); r(shade(L.skin, 1.1), 5, 2, 6, 1); }
  if (L.beard) { r(L.hair, 4, 10, 8, 2); r(dark, 7, 10, 2, 1); } else r(shade(L.skin, .6), 7, 10, 2, 1);
  r('#fff', 5, 6, 2, 2); r('#fff', 9, 6, 2, 2); r('#241a3a', 6, 6, 1, 2); r('#241a3a', 9, 6, 1, 2);
  r(dark, 7, 8, 2, 1);
  if (L.glasses) for (const x of [4, 9]) { r('#4a3b78', x, 8, 3, 1); r('#4a3b78', x === 4 ? 4 : 11, 6, 1, 2); r('#4a3b78', 7, 6, 2, 1); }
  if (L.fever) r('#7fdcff', 12, 4, 1, 2);
  const url = cv.toDataURL();
  cache.set(c.id, url);
  return url;
}
