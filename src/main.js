import './style.css';
import { ALL, CORE, DEPARTMENTS } from './data/departments.js';
import { BY_ID, CASES } from './data/cases.js';
import { RULES, Shift } from './engine.js';
import { icon, portrait } from './sprites.js';
import { play } from './sound.js';
import { rank, recordAnswer, recordShift, save, store } from './store.js';
import { createScene } from './scene.js';

const app = document.getElementById('app'), flash = document.getElementById('flash');
const $ = (sel) => app.querySelector(sel);
const num = (n) => n.toLocaleString('ru-RU');
const plural = (n, one, few, many) => {
  const d = n % 10, h = n % 100;
  return `${num(n)} ${d === 1 && h !== 11 ? one : d > 1 && d < 5 && (h < 12 || h > 14) ? few : many}`;
};
const years = (n) => plural(n, 'год', 'года', 'лет');
const who = (c) => `${c.sex === 'м' ? 'Мужчина' : 'Женщина'}, ${years(c.age)}`;
const clock = (s) => { s = Math.ceil(s); return `${String(s / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const TITLES = { shift: 'Ночная смена', hard: 'Сложная смена', train: 'Тренировка', mistakes: 'Работа над ошибками' };

let scene, shift = null, paused = false, busy = false, trainDepts = [...CORE];

function screen(name, html) {
  document.body.dataset.screen = name;
  app.innerHTML = html;
  app.scrollTop = 0;
  scrollTo(0, 0);
}
const soundButton = () => `<button class="square" data-do="sound" aria-pressed="${store.sound}" aria-label="Звук">${store.sound
  ? '<svg viewBox="0 0 10 10" aria-hidden="true"><path fill="currentColor" d="M0 3h2V2h1V1h2v8H3V8H2V7H0zM6 3h1v4H6zM8 2h1v6H8z"/></svg>'
  : '<svg viewBox="0 0 10 10" aria-hidden="true"><path fill="currentColor" d="M0 3h2V2h1V1h2v8H3V8H2V7H0zM6 3h1v1H6zM9 3h1v1H9zM7 4h2v2H7zM6 6h1v1H6zM9 6h1v1H9z"/></svg>'}</button>`;

// ——— Главный экран ———
function home() {
  shift = null; paused = false;
  scene.home();
  const r = rank(store.xp), bad = store.mistakes.length, known = CASES.filter((c) => store.seen[c.id]?.[0]).length;
  screen('home', `
    <header class="brand"><h1>ClinGame</h1><p>Ночь в приёмном. Решите, в какое отделение направить пациента.</p></header>
    <section class="menu">
      <button class="go" data-do="start" data-mode="shift"><b>Начать смену</b><span>90 секунд, 4 отделения${store.best.shift ? `. Рекорд ${num(store.best.shift)}` : ''}</span></button>
      <div class="pair">
        <button class="tile" data-do="start" data-mode="hard"><b>Сложная смена</b><span>120 секунд, 6 отделений${store.best.hard ? `. Рекорд ${num(store.best.hard)}` : ''}</span></button>
        <button class="tile" data-do="setup"><b>Тренировка</b><span>Без таймера и жизней</span></button>
        <button class="tile" data-do="start" data-mode="mistakes" ${bad ? '' : 'disabled'}><b>Ошибки</b><span>${bad ? plural(bad, 'пациент', 'пациента', 'пациентов') + ' на повторение' : 'Пока повторять нечего'}</span></button>
        <button class="tile" data-do="atlas"><b>Справочник</b><span>Открыто ${known} из ${CASES.length}</span></button>
      </div>
      <div class="rank"><span>${r.name}</span><i class="bar"><i style="width:${r.progress * 100}%"></i></i><span>${r.next ? `${num(r.next[0] - store.xp)} до звания «${r.next[1]}»` : `${num(store.xp)} очков`}</span></div>
      <div class="foot"><button class="link" data-do="help">Как играть</button>${soundButton()}</div>
      <p class="note">Учебная игра. Не используйте её для диагностики и лечения.</p>
    </section>`);
}

function setup() {
  screen('page', `
    <div class="sheet"><div class="top"><button class="link" data-do="home">Назад</button></div>
      <h2>Тренировка</h2><p>Выберите не меньше двух отделений. Время не идёт, ошибаться можно сколько угодно.</p>
      <div class="depts">${ALL.map((id) => deptButton(id, 'pick', trainDepts.includes(id))).join('')}</div>
      <button class="go" data-do="start" data-mode="train" ${trainDepts.length < 2 ? 'disabled' : ''}><b>Начать тренировку</b></button>
    </div>`);
}
function deptButton(id, action, pressed) {
  const d = DEPARTMENTS[id];
  return `<button class="dept" style="--c:${d.color}" data-do="${action}" data-dept="${id}" ${pressed === undefined ? '' : `aria-pressed="${pressed}"`}>${icon(d.icon)}<span>${d.name}</span></button>`;
}

function help() {
  screen('page', `
    <div class="sheet"><div class="top"><button class="link" data-do="home">Назад</button></div>
      <h2>Как играть</h2>
      <ul class="rules">
        <li><b>Направляйте пациентов.</b> Прочитайте жалобы и показатели, нажмите на отделение. На клавиатуре — цифры 1–6, дальше — Enter.</li>
        <li><b>Читайте разбор.</b> Он появляется после каждого ответа, и время в этот момент стоит.</li>
        <li><b>Отвечайте быстро и подряд.</b> За верный ответ 100 очков, ещё до 50 за скорость. Каждый следующий верный ответ подряд добавляет 10 %.</li>
        <li><b>Следите за красной рамкой.</b> Срочный пациент проходит без очереди и ждёт ${RULES.urgentSeconds} секунд.</li>
        <li><b>Не копите очередь.</b> Если в ней уже ${RULES.queueMax} человек, следующий уйдёт и заберёт жизнь.</li>
        <li><b>Берегите жизни.</b> Их ${RULES.lives}. Ошибка, опоздание к срочному и ушедший пациент отнимают по одной.</li>
      </ul>
      <button class="go" data-do="start" data-mode="shift"><b>Начать смену</b></button>
    </div>`);
}

function atlas() {
  screen('page', `
    <div class="sheet wide"><div class="top"><button class="link" data-do="home">Назад</button></div>
      <h2>Справочник</h2><p>Диагноз открывается, когда вы верно направите такого пациента.</p>
      ${ALL.map((id) => {
        const list = CASES.filter((c) => c.dept === id), open = list.filter((c) => store.seen[c.id]?.[0]), d = DEPARTMENTS[id];
        return `<section class="chapter" style="--c:${d.color}"><h3>${icon(d.icon)}${d.name}<small>${open.length} из ${list.length}</small></h3>
          ${open.map((c) => `<details><summary><img src="${portrait(c)}" alt="">${c.dx}</summary><p>${who(c)}. ${c.complaint}. <em>${c.vitals}</em></p><p>${c.why}</p></details>`).join('')}
          ${open.length < list.length ? `<p class="locked">${open.length ? 'Ещё не открыто' : 'Не открыто'}: ${list.length - open.length}</p>` : ''}</section>`;
      }).join('')}
    </div>`);
}

// ——— Смена ———
function start(mode) {
  if (busy) return;
  const depts = mode === 'shift' ? CORE : mode === 'train' ? ALL.filter((d) => trainDepts.includes(d)) : ALL;
  const cases = mode === 'mistakes' ? store.mistakes.map((id) => BY_ID[id]).filter(Boolean) : CASES.filter((c) => depts.includes(c.dept));
  if (!cases.length) return;
  busy = true;
  play('start');
  document.body.dataset.screen = 'enter';
  scene.home();
  scene.start(depts, () => {
    flash.className = ''; void flash.offsetWidth; flash.className = 'warm';
    busy = false; paused = false;
    shift = new Shift(mode, cases);
    shift.depts = depts;
    gameScreen();
    showPatient();
  });
}

function gameScreen() {
  const t = shift.timed;
  screen('game', `
    <div class="game" data-n="${shift.depts.length}">
      <div class="hud">
        ${t ? `<div><span>Время</span><b id="time"></b></div><div><span>Счёт</span><b id="score"></b></div>` : `<div><span>Верно</span><b id="right"></b></div><div><span>Пациент</span><b id="count"></b></div>`}
        <div><span>Комбо</span><b id="combo"></b></div>
        ${t ? '<div><span>Жизни</span><b id="lives"></b></div>' : ''}
        <button class="square" data-do="pause" aria-label="Пауза"><svg viewBox="0 0 10 10" aria-hidden="true"><path fill="currentColor" d="M2 1h2v8H2zM6 1h2v8H6z"/></svg></button>
      </div>
      ${t ? `<div class="queue"><span>Очередь</span><div id="queue"></div><i class="bar"><i id="load"></i></i></div>` : ''}
      <article id="patient" class="patient"></article>
      <h2 class="ask">Куда направить?</h2>
      <div class="depts">${shift.depts.map((id) => deptButton(id, 'answer')).join('')}</div>
      <div id="verdict" aria-live="polite"></div>
    </div>`);
}
function hud() {
  const s = shift, set = (id, v) => { const e = $('#' + id); if (e && e.textContent !== String(v)) e.textContent = v; };
  set('score', num(s.score)); set('combo', 'x' + s.combo);
  set('right', s.log.filter((l) => l.ok).length);
  set('count', s.cfg.once ? `${Math.min(s.log.length + (s.phase === 'play'), s.total)}/${s.total}` : s.log.length + (s.phase === 'play'));
  if (!s.timed) return;
  clockTick();
  $('#lives').innerHTML = Array.from({ length: RULES.lives }, (_, i) => `<i class="${i < s.lives ? '' : 'gone'}">${icon('life')}</i>`).join('');
  $('#lives').setAttribute('aria-label', String(Math.max(0, s.lives)));
  $('#queue').innerHTML = s.queue.map((c) => `<img class="${c.urgent ? 'urgent' : ''}" src="${portrait(c)}" alt="${c.urgent ? 'срочный' : 'ждёт'}">`).join('');
  $('#load').style.width = s.load * 100 + '%';
  $('#load').classList.toggle('full', s.load > .8);
  scene.queue(s.queue);
}
function clockTick() {
  const e = $('#time'), v = clock(shift.time);
  if (e.textContent !== v) { e.textContent = v; e.classList.toggle('low', shift.time <= 10); }
  const p = $('#patience');
  if (p && shift.patience !== null) p.style.width = shift.patience / RULES.urgentSeconds * 100 + '%';
}
function showPatient() {
  const c = shift.current;
  scene.patient(c);
  if (!shift.timed) scene.queue([]);
  const el = $('#patient');
  app.scrollTop = 0; scrollTo(0, 0);
  el.className = 'patient' + (c.urgent ? ' urgent' : '');
  el.innerHTML = `<img src="${portrait(c)}" alt=""><div><h3>${who(c)}</h3><p>${c.complaint}</p><p class="vitals">${c.vitals}</p></div>
    ${c.urgent ? `<div class="hurry"><span>Срочно</span>${shift.timed ? '<i class="bar"><i id="patience"></i></i>' : ''}</div>` : ''}`;
  el.animate?.([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180, easing: 'steps(5)' });
  $('#verdict').innerHTML = '';
  app.querySelectorAll('.game .dept').forEach((b) => { b.disabled = false; b.classList.remove('yes', 'no'); });
  if (c.urgent) play('alarm');
  hud();
}
function answer(dept) {
  if (paused || !shift) return;
  const r = shift.answer(dept);
  if (r) verdict(r);
}
function verdict(r) {
  recordAnswer(r);
  play(r.ok ? 'ok' : 'bad');
  scene.react(r.ok);
  if (!r.ok) hurt();
  const c = r.case, d = DEPARTMENTS[c.dept];
  app.querySelectorAll('.game .dept').forEach((b) => {
    b.disabled = true;
    if (b.dataset.dept === c.dept) b.classList.add('yes');
    else if (b.dataset.dept === r.dept) b.classList.add('no');
  });
  const life = shift.timed ? ', −1 жизнь' : '';
  const head = r.ok ? `Верно${r.points ? ` +${r.points}` : ''}` : (r.dept ? 'Неверно' : 'Время вышло') + life;
  $('#verdict').innerHTML = `<button class="verdict ${r.ok ? 'ok' : 'bad'}" data-do="next"><strong>${head}</strong>
    <span><b>${c.dx}.</b> ${r.ok ? '' : `Нужное отделение: ${d.name.toLowerCase()}. `}${c.why}</span><em>Дальше</em></button>`;
  $('.verdict').focus({ preventScroll: true });
  $('.verdict').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  hud();
}
function hurt() { flash.className = ''; void flash.offsetWidth; flash.className = 'hurt'; }
function next() {
  if (paused || shift?.phase !== 'review') return;
  shift.next();
  if (shift.phase === 'over') result(); else showPatient();
}
function pause(on) {
  if (!shift || shift.phase === 'over' || on === paused) return;
  paused = on;
  $('.pause')?.remove();
  $('.game').inert = on;
  if (!on) return;
  app.insertAdjacentHTML('beforeend', `<div class="pause" role="dialog" aria-modal="true" aria-label="Пауза"><div><h2>Пауза</h2><button class="go" data-do="resume"><b>Продолжить</b></button>
    ${shift.timed ? '' : '<button class="tile" data-do="finish"><b>Закончить и посмотреть итоги</b></button>'}<button class="tile" data-do="home"><b>Выйти в меню</b></button>${soundButton()}</div></div>`);
  $('.pause .go').focus();
}

function result() {
  const s = shift, isBest = recordShift(s), right = s.log.filter((l) => l.ok).length, wrong = s.log.filter((l) => !l.ok);
  const why = { time: 'Смена закончилась, вас сменили.', lives: 'Жизни кончились. Разберите ошибки и заступайте снова.', done: 'Все пациенты из списка приняты.', stop: 'Тренировка закончена.' }[s.over];
  play('end');
  shift = null; paused = false;
  scene.home();
  const byDept = ALL.map((id) => [id, s.log.filter((l) => l.case.dept === id)]).filter(([, l]) => l.length);
  screen('page', `
    <div class="sheet"><h2>${TITLES[s.mode]}</h2><p>${why}${s.lost ? ` Не дождались приёма: ${s.lost}.` : ''}</p>
      ${s.timed ? `<div class="total"><strong>${num(s.score)}</strong><span>${isBest ? 'Новый рекорд' : `Рекорд ${num(store.best[s.mode])}`}</span></div>` : ''}
      <dl class="facts"><div><dt>Верно</dt><dd>${right} из ${s.log.length}</dd></div><div><dt>Лучшее комбо</dt><dd>x${s.bestCombo}</dd></div><div><dt>Звание</dt><dd>${rank(store.xp).name}</dd></div></dl>
      ${byDept.map(([id, l]) => { const ok = l.filter((x) => x.ok).length, d = DEPARTMENTS[id]; return `<div class="score" style="--c:${d.color}"><span>${d.name}</span><i class="bar"><i style="width:${ok / l.length * 100}%"></i></i><span>${ok} из ${l.length}</span></div>`; }).join('')}
      <div class="again"><button class="go" data-do="${s.mode === 'mistakes' ? 'home' : 'start'}" data-mode="${s.mode}"><b>${s.mode === 'mistakes' ? 'В меню' : 'Ещё раз'}</b></button>
      ${s.mode === 'mistakes' ? '' : '<button class="tile" data-do="home"><b>В меню</b></button>'}</div>
      ${wrong.length ? `<h3>Что повторить</h3>${wrong.map(({ case: c, dept }) => `<article class="miss" style="--c:${DEPARTMENTS[c.dept].color}"><img src="${portrait(c)}" alt=""><div><b>${c.dx}</b><p>${c.complaint}.</p><p>${c.why}</p><p class="route">${dept ? `Вы выбрали: ${DEPARTMENTS[dept].name.toLowerCase()}. ` : ''}Нужно: ${DEPARTMENTS[c.dept].name.toLowerCase()}.</p></div></article>`).join('')}` : ''}
    </div>`);
}

// ——— Управление ———
const actions = {
  home, setup, help, atlas, next,
  start: (b) => start(b.dataset.mode),
  answer: (b) => answer(b.dataset.dept),
  pause: () => pause(true),
  resume: () => pause(false),
  finish: () => { shift.finish('stop'); result(); },
  pick: (b) => {
    const id = b.dataset.dept;
    trainDepts = trainDepts.includes(id) ? trainDepts.filter((d) => d !== id) : [...trainDepts, id];
    b.setAttribute('aria-pressed', trainDepts.includes(id));
    $('.go').disabled = trainDepts.length < 2;
  },
  sound: (b) => { store.sound = !store.sound; save(); b.outerHTML = soundButton(); play('tap'); },
};
app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (!b || b.disabled || busy) return;
  if (['setup', 'help', 'atlas', 'pick', 'home'].includes(b.dataset.do)) play('tap');
  actions[b.dataset.do](b);
});
addEventListener('keydown', (e) => {
  if (!shift || e.repeat) return;
  if (e.key === 'Escape') return pause(!paused);
  if (paused) return;
  const i = +e.key - 1;
  if (shift.phase === 'play' && shift.depts[i]) answer(shift.depts[i]);
  else if (shift.phase === 'review' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && shift?.timed) pause(true); });

let prev = performance.now();
function loop(now) {
  const dt = Math.min(.25, (now - prev) / 1000);
  prev = now;
  if (shift && !paused && shift.phase === 'play') {
    const event = shift.tick(dt);
    if (event === 'over') result();
    else if (event === 'expired') verdict(shift.last);
    else if (event) { play(event === 'left' ? 'bad' : 'arrive'); if (event === 'left') hurt(); hud(); }
    else if (shift.timed) clockTick();
  }
  requestAnimationFrame(loop);
}
// Вывески в 3D рисуются пиксельным шрифтом, поэтому ждём его загрузки
document.fonts.load('700 40px Handjet', 'Кard').catch(() => {}).then(() => {
  scene = createScene(document.getElementById('scene'));
  home();
  requestAnimationFrame(loop);
});
