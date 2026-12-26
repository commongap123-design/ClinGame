// Экраны: витрина, колода, своя колода.
const packInner = (d, i) => { const k = learned(d), t = d.items.length;
  return `<span class="top">${esc(d.tag)}</span><span class="bot">${esc(d.n)}<small>${k} из ${t} выучено</small><span class="blister">${Array.from({ length: 10 }, (_, j) => `<i class="${j < Math.ceil(k / t * 10) ? 'on' : ''}"></i>`).join('')}</span></span>`; };
const packStyle = i => `--c:${COLORS[i % 5]};--t:${i % 5 === 2 ? '#2b0b1c' : '#fff'}`;

function home() {
  const ds = allDecks(), all = ds.flatMap(d => d.items).length, k = ds.reduce((s, d) => s + learned(d), 0), m = missed();
  app.innerHTML = `<h1>Возьмите упаковку с полки</h1>
    <p>В каждой — группа препаратов, конспект и две игры. Ячейки блистера заполняются, когда препарат выучен.</p>
    <div class="stat"><span><b>${k}</b>из ${all} карточек выучено</span></div>
    <section class="clinic"><div class="queue">${['strep', 'valve', 'wasp', 'cough'].map(id => face(CASES.find(c => c.id === id).look)).join('')}</div>
      <div><h2>Приём пациентов</h2><p>Расспросите, найдите скрытое противопоказание и выберите препарат. Решено ${solved(CASES)} из ${CASES.length}.</p><button id="clinic">Начать приём</button></div></section>
    ${m.length ? `<button id="fix">Повторить ошибки: ${m.length}</button>` : ''}
    <nav class="rack" aria-label="Колоды">${ds.map((d, i) => `<div class="slot"><a class="pack" style="${packStyle(i)}" href="#deck-${esc(d.id)}">${packInner(d)}</a></div>`).join('')}
    <div class="slot"><a class="pack" style="--c:var(--paper);--t:#2b0b1c" href="#new"><span class="top">+</span><span class="bot">Своя колода<small>Из вашего конспекта</small></span></a></div></nav>`;
  $('#clinic').onclick = () => startCases();
  if (m.length) $('#fix').onclick = () => startCards(shuffle(m), 'Работа над ошибками');
}

function deckView(d) {
  const cs = casesFor(d);
  const i = allDecks().findIndex(x => x.id === d.id), S = Store.s, rec = g => S.best[d.id + ':' + g] ? ` Рекорд: ${S.best[d.id + ':' + g]}.` : '';
  app.innerHTML = `<a href="#home" class="btn ghost">Ко всем колодам</a>
    <div class="deck"><div class="pack" style="${packStyle(i)}">${packInner(d)}</div><div><h1>${esc(d.n)}</h1>
    <p>${plural(d.items.length, 'карточка', 'карточки', 'карточек')}, ${plural(d.g.length, 'группа', 'группы', 'групп')}. Выучено ${learned(d)}.</p>
    <div class="games"><button class="g1" id="g1"><b>Смена в аптеке</b><span>Разложите упаковки по ящикам.${rec('sort')}</span></button>
    <button class="g2" id="g2"><b>Кровоток</b><span>Ведите капсулу к верному ответу.${rec('run')}</span></button>
    <button class="g3" id="g3"><b>Карточки</b><span>Вспоминайте без спешки.</span></button>
    ${cs.length ? `<button class="g4" id="g4"><b>Приём</b><span>Клинические случаи. Решено ${solved(cs)} из ${cs.length}.</span></button>` : ''}</div>
    <div class="opts"><label class="opt"><input type="checkbox" id="timer" ${S.timer ? 'checked' : ''}>Смена на время, 60 секунд</label><label class="opt"><input type="checkbox" id="hints" ${S.hints ? 'checked' : ''}>Подсказки на ящиках</label></div></div></div>
    <h2>Конспект</h2>
    ${d.g.map((c, ci) => `<details ${ci ? '' : 'open'}><summary>${esc(c.n)}${c.h ? `<span>${esc(c.h)}</span>` : ''}</summary><div>${c.m ? `<p>${esc(c.m)}</p>` : ''}${c.e ? `<p><b>Важно.</b> ${esc(c.e)}</p>` : ''}
      <dl>${d.items.filter(x => x.c === ci).map(x => `<dt>${esc(x.name)}${(S.box[x.key] || 0) >= 2 ? ' <span class="know" title="Выучено">✓</span>' : ''}</dt><dd>${esc(x.note)}</dd>`).join('')}</dl></div></details>`).join('')}
    ${d.own ? '<div class="row" style="margin-top:20px"><button class="ghost" id="edit">Изменить колоду</button><button class="ghost" id="del">Удалить колоду</button></div>' : ''}`;
  $('#g1').onclick = () => startSort(d); $('#g2').onclick = () => startRunner(d);
  $('#g3').onclick = () => startCards(pick(d, 15).map(item => ({ item, deck: d })), d.n);
  if (cs.length) $('#g4').onclick = () => startCases(d);
  $('#timer').onchange = e => { S.timer = e.target.checked; Store.save(); };
  $('#hints').onchange = e => { S.hints = e.target.checked; Store.save(); };
  if (d.own) {
    $('#edit').onclick = () => editor(d);
    $('#del').onclick = e => { if (e.target.dataset.sure) { S.own = S.own.filter(o => o.id !== d.id); d.items.forEach(x => { delete S.box[x.key]; delete S.miss[x.key]; }); Store.save(); location.hash = 'home'; } else { e.target.dataset.sure = 1; e.target.textContent = 'Нажмите ещё раз, чтобы удалить'; } };
  }
}

// Строка: препарат; группа; пояснение
function parseOwn(text) {
  const g = new Map(), names = new Set(), bad = [];
  text.split('\n').forEach((l, i) => {
    if (!l.trim()) return;
    const [name, cls, ...rest] = l.split(/[;\t]/).map(s => s.trim().replaceAll('|', '/'));
    if (!name || !cls) return bad.push(i + 1);
    if (names.has(name)) return; names.add(name);
    if (!g.has(cls)) g.set(cls, []); g.get(cls).push(name + '|' + rest.join('; '));
  });
  return { g: [...g].map(([n, d]) => ({ n, d: d.join('\n') })), count: names.size, bad };
}
function editor(d) {
  let draft = {}; try { draft = !d && JSON.parse(localStorage.getItem('clingame-draft')) || {}; } catch { /* нет черновика */ }
  app.innerHTML = `<section class="play"><h1>${d ? 'Изменить колоду' : 'Своя колода'}</h1>
    <p>По одному препарату в строке: название; группа; пояснение. Можно вставить три столбца из таблицы. Нужно от 3 до 8 групп.</p>
    <label class="field">Название колоды<input type="text" id="own-name" maxlength="40" value="${esc(d?.n || draft.n || '')}"></label>
    <label class="field">Препараты<textarea id="own-text" placeholder="Гепарин; Прямые антикоагулянты; Контроль по АЧТВ&#10;Варфарин; Непрямые антикоагулянты; Контроль по МНО&#10;Клопидогрел; Антиагреганты; Блокатор P2Y₁₂">${esc(d?.src || draft.t || '')}</textarea></label>
    <p id="own-msg" role="alert"></p><div class="row"><button id="own-save">Сохранить колоду</button><button class="ghost" id="own-no">Отмена</button></div></section>`;
  const nm = $('#own-name'), tx = $('#own-text'), msg = $('#own-msg');
  if (!d) nm.oninput = tx.oninput = () => { try { localStorage.setItem('clingame-draft', JSON.stringify({ n: nm.value, t: tx.value })); } catch { /* черновик не сохранится */ } };
  $('#own-no').onclick = () => d ? deckView(d) : location.hash = 'home';
  $('#own-save').onclick = () => {
    const r = parseOwn(tx.value), n = nm.value.trim();
    const err = !n ? 'Введите название колоды.' : r.bad.length ? 'Не хватает группы в строках: ' + r.bad.join(', ') + '. Разделите название и группу точкой с запятой.'
      : r.g.length < 3 ? 'Групп сейчас ' + r.g.length + ', нужно хотя бы 3.' : r.g.length > 8 ? 'Групп сейчас ' + r.g.length + ', на экран помещается не больше 8.' : '';
    if (err) return msg.textContent = err;
    const raw = { id: d?.id || 'own' + Date.now().toString(36), n, tag: 'моё', own: true, src: tx.value, g: r.g }, own = Store.s.own, i = own.findIndex(o => o.id === raw.id);
    if (i < 0) own.push(raw); else own[i] = raw;
    if (!Store.save()) return msg.textContent = 'Браузер не дал сохранить колоду. Она останется до закрытия страницы.';
    try { localStorage.removeItem('clingame-draft'); } catch { /* уже недоступно */ }
    if (location.hash === '#deck-' + raw.id) route(); else location.hash = 'deck-' + raw.id;
  };
}

function route() {
  stopGame?.(); stopGame = null;
  const h = location.hash.slice(1), d = h.startsWith('deck-') && allDecks().find(x => 'deck-' + x.id === h);
  if (d) deckView(d); else if (h === 'new') editor(); else home();
  scrollTo(0, 0);
}
function paintSound() { const b = $('#sound'); b.textContent = Store.s.sound ? 'Звук вкл.' : 'Звук выкл.'; b.setAttribute('aria-pressed', Store.s.sound); }
{
  $('#sound').onclick = () => { Store.s.sound = !Store.s.sound; Store.save(); paintSound(); SND.tick(); }; paintSound();
  $('.logo').onclick = () => { if (['', '#home'].includes(location.hash)) route(); };
  addEventListener('hashchange', route); route();
}
