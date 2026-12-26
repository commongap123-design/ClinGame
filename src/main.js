import './style.css';
import { ALL, CORE, DEPARTMENTS } from './data/departments.js';
import { BY_ID, CASES } from './data/cases.js';
import { RULES, Shift } from './engine.js';
import { icon, portrait } from './sprites.js';
import { play } from './sound.js';
import { rank, recordAnswer, recordShift, save, store } from './store.js';
import { createScene } from './scene.js';
import * as cloud from './cloud.js';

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

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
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
  shift = null; paused = false; intent = null;
  scene.home();
  const me = cloud.player(), r = rank(store.xp), bad = store.mistakes.length, known = CASES.filter((c) => store.seen[c.id]?.[0]).length;
  screen('home', `
    <header class="brand"><h1>ClinGame</h1><p>Ночь в приёмном. Решите, в какое отделение направить пациента.</p></header>
    <section class="menu">
      <button class="go" data-do="start" data-mode="shift"><b>Начать смену</b><span>90 секунд, 4 отделения${store.best.shift ? `. Рекорд ${num(store.best.shift)}` : ''}</span></button>
      <div class="pair">
        <button class="tile" data-do="start" data-mode="hard"><b>Сложная смена</b><span>120 секунд, 6 отделений${store.best.hard ? `. Рекорд ${num(store.best.hard)}` : ''}</span></button>
        <button class="tile" data-do="setup"><b>Тренировка</b><span>Без таймера и жизней</span></button>
        <button class="tile" data-do="start" data-mode="mistakes" ${bad ? '' : 'disabled'}><b>Ошибки</b><span>${bad ? plural(bad, 'пациент', 'пациента', 'пациентов') + ' на повторение' : 'Пока повторять нечего'}</span></button>
        <button class="tile" data-do="atlas"><b>Справочник</b><span>Конспекты болезней, изучено ${known} из ${CASES.length}</span></button>
        <button class="tile" data-do="rating"><b>Рейтинг</b><span>Лучшие смены всех игроков</span></button>
        <button class="tile" data-do="account"><b>${me ? esc(me.nick) : 'Войти'}</b><span>${me ? 'Ваш аккаунт' : 'Чтобы попасть в рейтинг'}</span></button>
      </div>
      <div class="rank"><span>${r.name}</span><i class="bar"><i style="width:${r.progress * 100}%"></i></i><span>${r.next ? `${num(r.next[0] - store.xp)} до звания «${r.next[1]}»` : `${num(store.xp)} очков`}</span></div>
      <div class="foot"><button class="link" data-do="help">Как играть</button>${soundButton()}</div>
      <p class="note">Учебная игра, случаи пока не проверены врачом. Не используйте её для диагностики и лечения.</p>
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

const notes = (c) => `<dl class="notes"><dt>Суть</dt><dd>${c.about}</dd><dt>Диагностика</dt><dd>${c.tests}</dd><dt>Лечение</dt><dd>${c.care}</dd></dl>`;
const guide = { dept: 'cardio', find: '' };
function atlas(b) {
  if (b?.dataset.dept) { guide.dept = b.dataset.dept; guide.find = ''; }
  screen('page', `
    <div class="sheet wide"><div class="top"><button class="link" data-do="home">Назад</button></div>
      <h2>Справочник</h2><p>Конспекты по всем ${CASES.length} болезням. Галочкой отмечены те, где вы верно направили пациента.</p>
      <label>Найти болезнь или симптом<input id="find" type="search" autocomplete="off" value="${esc(guide.find)}"></label>
      <div class="chips">${ALL.map((id) => {
        const list = CASES.filter((c) => c.dept === id), d = DEPARTMENTS[id];
        return `<button style="--c:${d.color}" data-do="atlas" data-dept="${id}">${icon(d.icon)}<span>${d.name}</span><small>${list.filter((c) => store.seen[c.id]?.[0]).length} из ${list.length}</small></button>`;
      }).join('')}</div>
      <div id="found"></div>
    </div>`);
  found();
}
const plain = (s) => s.toLowerCase().replace(/ё/g, 'е');
function found() {
  const words = plain(guide.find).split(/\s+/).filter(Boolean);
  const list = CASES.filter((c) => (words.length
    ? words.every((w) => plain(`${c.dx} ${c.complaint} ${c.why} ${c.about}`).includes(w)) : c.dept === guide.dept))
    .sort((a, b) => (words.length ? plain(b.dx).includes(words[0]) - plain(a.dx).includes(words[0]) : 0) || a.dx.localeCompare(b.dx, 'ru'));
  app.querySelectorAll('.chips button').forEach((b) => b.setAttribute('aria-pressed', !words.length && b.dataset.dept === guide.dept));
  $('#found').innerHTML = list.map((c) => `<details class="illness" style="--c:${DEPARTMENTS[c.dept].color}"><summary><img src="${portrait(c)}" alt=""><span>${c.dx}</span>${store.seen[c.id]?.[0] ? '<b aria-label="изучено">✓</b>' : ''}</summary>
    ${notes(c)}<p class="sample"><b>Пример.</b> ${who(c)}. ${c.complaint}. <em>${c.vitals}</em></p><p>${c.why}</p></details>`).join('')
    || '<p>Ничего не нашлось. Попробуйте другое слово или его часть.</p>';
}

// ——— Смена ———
let intent = null; // какую смену начать после входа
function start(mode) {
  if (busy) return;
  if ((mode === 'shift' || mode === 'hard') && !cloud.player() && !store.owner && !store.guest) {
    intent = mode;
    return account({ dataset: { form: 'register' } });
  }
  intent = null;
  const depts = mode === 'shift' ? CORE : mode === 'train' ? ALL.filter((d) => trainDepts.includes(d)) : ALL;
  const cases = mode === 'mistakes' ? store.mistakes.map((id) => BY_ID[id]).filter(Boolean) : CASES.filter((c) => depts.includes(c.dept));
  if (!cases.length) return;
  busy = true;
  const ticket = mode === 'shift' || mode === 'hard' ? cloud.startShift(mode).catch(() => null) : null;
  play('start');
  document.body.dataset.screen = 'enter';
  scene.home();
  scene.start(depts, () => {
    flash.className = ''; void flash.offsetWidth; flash.className = 'warm';
    busy = false; paused = false;
    shift = new Shift(mode, cases);
    shift.depts = depts;
    shift.ticket = ticket;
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
    <span><b>${c.dx}.</b> ${r.ok ? '' : `Нужное отделение: ${d.name.toLowerCase()}. `}${c.why}</span><em>Дальше</em></button><details class="more"><summary>Конспект</summary>${notes(c)}</details>`;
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
      ${s.timed ? `<div class="total"><strong>${num(s.score)}</strong><span>${isBest ? 'Новый рекорд' : `Рекорд ${num(store.best[s.mode])}`}</span></div><p id="place" aria-live="polite"></p>` : ''}
      <dl class="facts"><div><dt>Верно</dt><dd>${right} из ${s.log.length}</dd></div><div><dt>Лучшее комбо</dt><dd>x${s.bestCombo}</dd></div><div><dt>Звание</dt><dd>${rank(store.xp).name}</dd></div></dl>
      ${byDept.map(([id, l]) => { const ok = l.filter((x) => x.ok).length, d = DEPARTMENTS[id]; return `<div class="score" style="--c:${d.color}"><span>${d.name}</span><i class="bar"><i style="width:${ok / l.length * 100}%"></i></i><span>${ok} из ${l.length}</span></div>`; }).join('')}
      <div class="again"><button class="go" data-do="${s.mode === 'mistakes' ? 'home' : 'start'}" data-mode="${s.mode}"><b>${s.mode === 'mistakes' ? 'В меню' : 'Ещё раз'}</b></button>
      ${s.mode === 'mistakes' ? '' : '<button class="tile" data-do="home"><b>В меню</b></button>'}</div>
      ${wrong.length ? `<h3>Что повторить</h3>${wrong.map(({ case: c, dept }) => `<article class="miss" style="--c:${DEPARTMENTS[c.dept].color}"><img src="${portrait(c)}" alt=""><div><b>${c.dx}</b><p>${c.complaint}.</p><p>${c.why}</p><p class="route">${dept ? `Вы выбрали: ${DEPARTMENTS[dept].name.toLowerCase()}. ` : ''}Нужно: ${DEPARTMENTS[c.dept].name.toLowerCase()}.</p><details class="more"><summary>Конспект</summary>${notes(c)}</details></div></article>`).join('')}` : ''}
    </div>`);
  if (s.timed) submit(s);
  cloud.sync().catch(() => {});
}

// ——— Рейтинг и аккаунт ———
const waiting = {}; // лучшие смены гостя, по одной на режим: отправим, когда он войдёт
async function send(s) {
  const id = await s.ticket;
  if (!id) throw new Error('Смена не попала в рейтинг: в её начале не было связи с сервером');
  const log = s.log.map((l) => [l.case.id, l.dept, l.sec]);
  for (let attempt = 0; ; attempt++) {
    try { return await cloud.finishShift(id, log); } catch (e) {
      if (!e.retry || attempt === 3) throw e;
      await new Promise((r) => setTimeout(r, 1500 * 2 ** attempt));
    }
  }
}
let claimed = null;
function claim() {
  const list = Object.values(waiting);
  if (!list.length || !cloud.player()) return;
  for (const s of list) delete waiting[s.mode];
  board.mode = list.at(-1).mode; board.week = false;
  claimed = Promise.all(list.map((s) => send(s).then(() => '', (e) => `${e.message}. `))).then((r) => r.join(''));
}
async function submit(s) {
  const el = $('#place');
  const say = (html) => { el.innerHTML = html; };
  if (!s.score) return say('Без верных ответов смена в рейтинг не идёт.');
  if (!cloud.player()) {
    if (!await s.ticket) return say('Нет связи с сервером, поэтому смена не попадёт в рейтинг.');
    const old = waiting[s.mode];
    s.at = Date.now();
    if (!old || s.score >= old.score || s.at - old.at > 30 * 60e3) waiting[s.mode] = s;
    return say('Вы играете без аккаунта. Выберите ник, и ваш лучший результат появится в рейтинге. <button class="tile" data-do="account" data-form="register"><b>Попасть в рейтинг</b></button>');
  }
  say('Отправляем результат в рейтинг…');
  try { await send(s); } catch (e) { return say(esc(e.message) + '.'); }
  try {
    const mine = (await cloud.leaderboard(s.mode, false)).find((r) => r.me);
    say(`${mine ? `Вы на ${num(mine.place)}-м месте с результатом ${num(mine.score)}.` : 'Результат принят.'} <button class="link" data-do="rating" data-mode="${s.mode}">Открыть рейтинг</button>`);
  } catch { say('Результат принят в рейтинг.'); }
}

const board = { mode: 'shift', week: false };
async function rating(b) {
  if (b?.dataset.mode) board.mode = b.dataset.mode;
  if (b?.dataset.week) board.week = b.dataset.week === '1';
  const { mode, week } = board;
  const tab = (attr, on, name) => `<button data-do="rating" ${attr} aria-pressed="${on}">${name}</button>`;
  screen('page', `
    <div class="sheet"><div class="top"><button class="link" data-do="home">Назад</button></div>
      <h2>Рейтинг</h2>
      <div class="tabs">${tab('data-mode="shift"', mode === 'shift', 'Ночная смена')}${tab('data-mode="hard"', mode === 'hard', 'Сложная смена')}</div>
      <div class="tabs">${tab('data-week="0"', !week, 'За всё время')}${tab('data-week="1"', week, 'За 7 дней')}</div>
      <div id="board" aria-live="polite"><p>Загружаем…</p></div>
    </div>`);
  const el = $('#board');
  try {
    const trouble = await claimed;
    claimed = null;
    const rows = await cloud.leaderboard(mode, week);
    el.innerHTML = (trouble ? `<p>${esc(trouble)}</p>` : '') + (rows.length ? `<ol class="board">${rows.map((r) => `<li class="${r.me ? 'me' : ''}"><b>${num(r.place)}</b><span>${esc(r.nick)}${r.me ? ' (вы)' : ''}</span><small>${r.correct} из ${r.answered}</small><strong>${num(r.score)}</strong></li>`).join('')}</ol>` : '<p>Здесь пока никого. Отработайте смену и займите первое место.</p>')
      + (cloud.player() ? '' : '<p class="join"><button class="link" data-do="account" data-form="register">Создайте аккаунт</button>, чтобы попасть в рейтинг.</p>');
  } catch (e) { el.innerHTML = `<p>${esc(e.message)}.</p><button class="tile" data-do="rating"><b>Повторить</b></button>`; }
}

const FORMS = {
  login: { title: 'Вход', go: 'Войти', pass: 'Пароль', links: [['register', 'Создать аккаунт'], ['recover', 'Забыли пароль?']] },
  register: { title: 'Новый аккаунт', go: 'Создать аккаунт', pass: 'Пароль, от 8 символов', links: [['login', 'Уже есть аккаунт']] },
  recover: { title: 'Новый пароль', go: 'Сменить пароль', pass: 'Новый пароль, от 8 символов', links: [['login', 'Вспомнили пароль? Войти']] },
};
function account(b) {
  const me = cloud.player();
  if (me) {
    return screen('page', `
      <div class="sheet"><div class="top"><button class="link" data-do="home">Назад</button></div>
        <h2>${esc(me.nick)}</h2><p>${rank(store.xp).name}, ${plural(store.xp, 'очко', 'очка', 'очков')} за всё время. Прогресс сохраняется в аккаунте и доступен на любом устройстве.</p>
        <button class="tile" data-do="rating"><b>Рейтинг</b></button>
        <button class="tile" data-do="logout"><b>Выйти</b></button>
        <button class="link danger" data-do="remove">Удалить аккаунт и все результаты</button>
        <p id="problem" class="problem" role="alert"></p>
      </div>`);
  }
  const kind = b?.dataset.form ?? 'login', f = FORMS[kind], typed = $('#nick')?.value ?? '';
  screen('page', `
    <form class="sheet" data-form="${kind}" novalidate><div class="top"><button type="button" class="link" data-do="home">Назад</button></div>
      <h2>${intent && kind === 'register' ? 'Выберите ник' : f.title}</h2>
      ${kind === 'register' ? `<p>${intent ? 'С ником ваши смены попадут в общий рейтинг, и друзья увидят результат.' : 'Прогресс с этого устройства перейдёт в аккаунт.'} Почта не нужна. Ник видят все, поэтому не пишите настоящее имя.</p>` : ''}
      <label>Ник<input id="nick" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="16" value="${esc(typed)}"></label>
      ${kind === 'recover' ? '<label>Код восстановления<input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX"></label>' : ''}
      <label>${f.pass}<input id="pass" type="password" name="password" autocomplete="${kind === 'login' ? 'current-password' : 'new-password'}"></label>
      <p id="problem" class="problem" role="alert"></p>
      <button class="go"><b>${f.go}</b></button>
      ${intent ? '<button type="button" class="tile" data-do="guest"><b>Играть без рейтинга</b></button>' : ''}
      <div class="links">${f.links.map(([to, name]) => `<button type="button" class="link" data-do="account" data-form="${to}">${name}</button>`).join('')}</div>
    </form>`);
  $('#nick').focus();
}
async function sendForm(form) {
  const kind = form.dataset.form, nick = cloud.cleanNick($('#nick').value), pass = $('#pass').value, go = form.querySelector('.go');
  const problem = (t) => { const e = form.querySelector('#problem'); e.textContent = t; };
  const wrong = cloud.nickProblem(nick) || (kind !== 'login' && pass.length < 8 ? 'Пароль должен быть не короче 8 символов' : !pass ? 'Введите пароль' : '');
  if (wrong) return problem(wrong);
  problem('');
  go.disabled = true;
  try {
    const code = kind === 'login' ? null : kind === 'register' ? await cloud.register(nick, pass) : await cloud.recover(nick, pass, $('#code').value);
    // Код показываем сразу: он уже действует, даже если вход следом не удастся
    if (code) showCode(code);
    await cloud.login(nick, pass).catch((e) => { if (!code) throw e; });
    claim();
    await cloud.sync().catch(() => {});
    if (!code && form.isConnected) proceed();
  } catch (e) { problem(e.message); go.disabled = false; }
}
// После входа: к смене, ради которой входили, к рейтингу с новым результатом или в меню
function proceed() {
  if (intent) start(intent);
  else if (claimed) rating();
  else home();
}
function showCode(code) {
  screen('page', `
    <div class="sheet"><h2>Сохраните код</h2>
      <p>Если забудете пароль, войти поможет только этот код. Запишите его или сделайте снимок экрана: больше мы его не покажем.</p>
      <output class="code">${esc(code)}</output>
      <button class="tile" data-do="copy" data-code="${esc(code)}"><b>Скопировать</b></button>
      <button class="go" data-do="proceed"><b>Код сохранён, продолжить</b></button>
    </div>`);
}
// Опасные кнопки срабатывают со второго нажатия
function sure(b, text) {
  if (b.dataset.sure) return true;
  b.dataset.sure = 1;
  (b.querySelector('b') ?? b).textContent = text;
  return false;
}
async function leave(b) {
  if (!b.dataset.sure) {
    b.disabled = true;
    try { await cloud.sync(); } catch {
      b.disabled = false;
      $('#problem').textContent = 'Нет связи: последние результаты ещё не сохранены в аккаунте и при выходе пропадут.';
      return sure(b, 'Всё равно выйти');
    }
  }
  await cloud.logout();
  home();
}
async function remove(b) {
  if (!sure(b, 'Удалить навсегда? Нажмите ещё раз')) return;
  b.disabled = true;
  try { await cloud.removeAccount(); home(); } catch (e) { b.disabled = false; $('#problem').textContent = e.message; }
}

// ——— Управление ———
const actions = {
  home, setup, help, atlas, next, rating, account, remove, proceed,
  guest: () => { store.guest = true; save(); start(intent); },
  logout: leave,
  copy: async (b) => {
    let done = true;
    try { await navigator.clipboard.writeText(b.dataset.code); } catch { done = false; }
    b.querySelector('b').textContent = done ? 'Скопировано' : 'Не вышло, выделите код и скопируйте вручную';
  },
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
app.addEventListener('input', (e) => { if (e.target.id === 'find') { guide.find = e.target.value; found(); } });
app.addEventListener('submit', (e) => { e.preventDefault(); if (!e.target.querySelector('.go').disabled) sendForm(e.target); });
addEventListener('keydown', (e) => {
  if (!shift || e.repeat) return;
  if (e.key === 'Escape') return pause(!paused);
  if (paused) return;
  const i = +e.key - 1;
  if (shift.phase === 'play' && shift.depts[i]) answer(shift.depts[i]);
  else if (shift.phase === 'review' && (e.key === 'Enter' || e.key === ' ') && !e.target.closest?.('details')) { e.preventDefault(); next(); }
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
  cloud.restore().then(() => cloud.sync()).catch(() => {}).then(() => {
    if (cloud.player() && document.body.dataset.screen === 'home') home();
  });
});
