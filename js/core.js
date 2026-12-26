// Общее: хранение прогресса, звук, подготовка колод и вопросов.
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plural = (n, a, b, c) => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
const COLORS = ['var(--tomato)', 'var(--blue)', 'var(--yellow)', 'var(--teal)', 'var(--plum)'];

// box: 0 — не знаю, 2 и выше — выучено; miss — последний ответ был ошибочным
const Store = {
  s: { box: {}, miss: {}, best: {}, cases: {}, own: [], sound: true, timer: true, hints: true },
  load() { try { Object.assign(this.s, JSON.parse(localStorage.getItem('clingame') || '{}')); } catch { /* хранилище недоступно */ } },
  write() { try { localStorage.setItem('clingame', JSON.stringify(this.s)); return true; } catch { return false; } },
  save() { this.s.t = Date.now(); this.onSave?.(); return this.write(); }, // t — время записи, нужно облаку Telegram
  mark(item, ok) {
    const s = this.s;
    if (ok) { s.box[item.key] = Math.min(3, (s.box[item.key] || 0) + 1); delete s.miss[item.key]; }
    else { s.box[item.key] = 0; s.miss[item.key] = 1; }
    this.save();
  },
  best(id, v) { const old = this.s.best[id] || 0; if (v > old) { this.s.best[id] = v; this.save(); } return v > old; },
};
Store.load();

const allDecks = () => [...DECKS, ...Store.s.own.map(makeDeck)];
const learned = d => d.items.filter(i => (Store.s.box[i.key] || 0) >= 2).length;
const missed = () => allDecks().flatMap(d => d.items.filter(i => Store.s.miss[i.key]).map(item => ({ item, deck: d })));
// Сначала то, что знаем хуже
const pick = (d, n) => shuffle(shuffle(d.items).sort((a, b) => (Store.s.box[a.key] || 0) - (Store.s.box[b.key] || 0)).slice(0, n));

let actx;
function beep(...notes) {
  if (!Store.s.sound) return;
  try {
    actx ??= new AudioContext(); actx.resume();
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * .08;
      o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .16);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + .17);
    });
  } catch { /* без звука */ }
}
const SND = { ok: () => beep(620, 930), no: () => beep(220, 160), tick: () => beep(440), end: () => beep(520, 660, 780, 1040) };

// Вопрос с тремя вариантами для «Кровотока»
function makeQuestion(d, item) {
  const g = d.g, c = g[item.c], other = shuffle(g.map((_, i) => i).filter(i => i !== item.c)).slice(0, 2);
  const kinds = ['class', 'class', 'drug'].concat(c.q ? ['clue'] : []);
  const kind = kinds[Math.random() * kinds.length | 0];
  const groups = () => shuffle([item.c, ...other]).map(i => ({ t: g[i].n, ok: i === item.c }));
  const why = `${item.name}: ${c.n}. ${item.note}`;
  if (kind === 'class') return { item, q: `${item.name}: ${d.ask || 'какая это группа?'}`, a: groups(), why };
  if (kind === 'clue') return { item: null, title: c.n, c: item.c, q: (d.clue || 'Угадайте группу: ') + c.q, a: groups(), why: `${c.n}. ${c.m}` };
  const names = other.map(i => shuffle(d.items.filter(x => x.c === i && x.name !== item.name))[0]).filter(Boolean);
  return { item, q: d.askBack ? `${d.askBack}«${c.n}»?` : `Кто из них относится к группе «${c.n}»?`, a: shuffle([item, ...names]).map(x => ({ t: x.name, ok: x === item })), why };
}

const Share = { fn: null }; // задаётся в telegram.js
let stopGame = null; // останавливает текущую игру при уходе с экрана
function results(d, r) {
  stopGame = null; SND.end();
  const rec = Store.best(d.id + ':' + r.game, r.score);
  app.innerHTML = `<section class="play"><h1>${r.title}</h1><p class="score">${r.score}</p>
    <p>${rec ? 'Новый рекорд. ' : 'Рекорд: ' + (Store.s.best[d.id + ':' + r.game] || 0) + '. '}${r.text}</p>
    ${r.miss.length ? `<h2>Что повторить</h2><ul class="miss">${r.miss.map(m => `<li><b>${esc(m.title)}</b><br>${esc(m.why)}</li>`).join('')}</ul>` : '<p>Ни одной ошибки.</p>'}
    <div class="row">${Share.fn ? '<button id="share">Поделиться</button>' : ''}<button id="again">Сыграть ещё</button><a class="btn ghost" href="#deck-${esc(d.id)}" id="back">${r.back || 'К колоде'}</a></div></section>`;
  $('#again').onclick = r.again;
  if (Share.fn) $('#share').onclick = () => Share.fn(`Мой счёт в ClinGame: ${r.score}${d.n ? ', колода «' + d.n + '»' : ''}. Сможешь больше?`, d.id);
  $('#back').onclick = e => { e.preventDefault(); route(); };
  scrollTo(0, 0);
}
